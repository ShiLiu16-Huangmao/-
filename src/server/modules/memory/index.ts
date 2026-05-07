// ─── Memory Service ───
// Long-term memory + user preferences + conversation history.
// Persisted to SQLite. Used by ContentEngine for personalization.

import type { IMemoryService, SessionStats } from '../../../shared/types/modules.js';
import type { UserPreferences, ConversationEntry } from '../../../shared/types/models.js';
import { getDatabase } from '../../core/database.js';
import { createLogger } from '../../../shared/utils/index.js';
import { DEFAULT_PREFERENCES, MEMORY } from '../../../shared/constants/index.js';
import { v4 as uuid } from 'uuid';
import type { AppEventBus } from '../../core/event-bus.js';

const log = createLogger('memory');

export function createMemoryService(eventBus: AppEventBus): IMemoryService {
  const db = getDatabase();

  const service: IMemoryService = {
    name: 'MemoryService',

    async init() {
      // Ensure default preferences exist
      const prefs = await service.getPreferences();
      log.info(`Initialized (listener: ${prefs.nickname})`);
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async getPreferences(): Promise<UserPreferences> {
      const rows = db
        .prepare('SELECT key, value FROM preferences')
        .all() as Array<{ key: string; value: string }>;

      const stored: Record<string, unknown> = {};
      for (const row of rows) {
        try {
          stored[row.key] = JSON.parse(row.value);
        } catch {
          stored[row.key] = row.value;
        }
      }

      return {
        nickname: (stored.nickname as string) ?? DEFAULT_PREFERENCES.nickname,
        language: (stored.language as UserPreferences['language']) ?? DEFAULT_PREFERENCES.language,
        voiceId: (stored.voiceId as string) ?? DEFAULT_PREFERENCES.voiceId,
        preferredGenres: (stored.preferredGenres as string[]) ?? [...DEFAULT_PREFERENCES.preferredGenres],
        preferredMoods: (stored.preferredMoods as UserPreferences['moods']) ?? [...DEFAULT_PREFERENCES.preferredMoods],
        location: (stored.location as string) ?? DEFAULT_PREFERENCES.location,
        scheduleEnabled: (stored.scheduleEnabled as boolean) ?? DEFAULT_PREFERENCES.scheduleEnabled,
        weatherEnabled: (stored.weatherEnabled as boolean) ?? DEFAULT_PREFERENCES.weatherEnabled,
        musicRatio: (stored.musicRatio as number) ?? DEFAULT_PREFERENCES.musicRatio,
        activeHours: (stored.activeHours as { start: number; end: number }) ?? { ...DEFAULT_PREFERENCES.activeHours },
        updatedAt: (stored.updatedAt as number) ?? Date.now(),
      };
    },

    async updatePreferences(partial: Partial<UserPreferences>): Promise<UserPreferences> {
      const current = await service.getPreferences();
      const updated: UserPreferences = { ...current, ...partial, updatedAt: Date.now() };

      const upsert = db.prepare(
        `INSERT INTO preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      );

      const tx = db.transaction(() => {
        upsert.run('nickname', JSON.stringify(updated.nickname));
        upsert.run('language', JSON.stringify(updated.language));
        upsert.run('voiceId', JSON.stringify(updated.voiceId));
        upsert.run('preferredGenres', JSON.stringify(updated.preferredGenres));
        upsert.run('preferredMoods', JSON.stringify(updated.preferredMoods));
        upsert.run('location', JSON.stringify(updated.location));
        upsert.run('scheduleEnabled', JSON.stringify(updated.scheduleEnabled));
        upsert.run('weatherEnabled', JSON.stringify(updated.weatherEnabled));
        upsert.run('musicRatio', JSON.stringify(updated.musicRatio));
        upsert.run('activeHours', JSON.stringify(updated.activeHours));
        upsert.run('updatedAt', JSON.stringify(updated.updatedAt));
      });

      tx();
      log.info('Preferences updated');
      eventBus.emit('user:preferencesUpdated', { preferences: updated });
      return updated;
    },

    async getConversationHistory(limit = 20): Promise<ConversationEntry[]> {
      const rows = db
        .prepare('SELECT * FROM conversations ORDER BY timestamp DESC LIMIT ?')
        .all(limit) as Array<Record<string, unknown>>;

      return rows.map((row) => ({
        id: row.id as string,
        role: row.role as ConversationEntry['role'],
        content: row.content as string,
        timestamp: row.timestamp as number,
        metadata: JSON.parse((row.metadata as string) || '{}'),
      })).reverse();
    },

    async addConversationEntry(entry: Omit<ConversationEntry, 'id'>): Promise<void> {
      const id = uuid();
      db.prepare(
        `INSERT INTO conversations (id, role, content, timestamp, metadata)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(id, entry.role, entry.content, entry.timestamp, JSON.stringify(entry.metadata));

      // Auto-trim if over limit
      const count = (db.prepare('SELECT COUNT(*) as c FROM conversations').get() as { c: number }).c;
      if (count > MEMORY.MAX_CONVERSATION_HISTORY) {
        await service.trimHistory(MEMORY.TRIM_TO_COUNT);
      }
    },

    async remember(key: string, value: unknown): Promise<void> {
      const upsert = db.prepare(
        `INSERT INTO preferences (key, value, updated_at) VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      );
      upsert.run(`memory:${key}`, JSON.stringify(value));
    },

    async recall<T>(key: string): Promise<T | null> {
      const row = db.prepare('SELECT value FROM preferences WHERE key = ?').get(`memory:${key}`) as { value: string } | undefined;
      if (!row) return null;
      try {
        return JSON.parse(row.value) as T;
      } catch {
        return null;
      }
    },

    async forget(key: string): Promise<void> {
      db.prepare('DELETE FROM preferences WHERE key = ?').run(`memory:${key}`);
    },

    async getSessionStats(): Promise<SessionStats> {
      const totalConversations = (db.prepare('SELECT COUNT(*) as c FROM conversations').get() as { c: number }).c;
      const firstRow = db.prepare('SELECT MIN(timestamp) as ts FROM conversations').get() as { ts: number | null };
      const lastRow = db.prepare('SELECT MAX(timestamp) as ts FROM conversations').get() as { ts: number | null };

      return {
        totalConversations,
        totalListeningTimeMs: 0, // Tracked by broadcast module
        favoriteGenres: [],
        favoriteTracks: [],
        sessionCount: 1,
        firstSessionAt: firstRow?.ts ?? null,
        lastSessionAt: lastRow?.ts ?? null,
      };
    },

    async trimHistory(keepCount: number): Promise<void> {
      db.prepare(
        `DELETE FROM conversations WHERE id NOT IN (
           SELECT id FROM conversations ORDER BY timestamp DESC LIMIT ?
         )`,
      ).run(keepCount);
      log.info(`Trimmed conversation history to ${keepCount}`);
    },
  };

  return service;
}
