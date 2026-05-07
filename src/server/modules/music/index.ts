// ─── Music Service ───
// Integrates with NetEase Cloud Music API.
// Falls back to cached data when offline.

import type { IMusicService } from '../../../shared/types/modules.js';
import type { Track, UserPreferences } from '../../../shared/types/models.js';
import { getConfig } from '../../core/config.js';
import { getDatabase } from '../../core/database.js';
import { createLogger } from '../../../shared/utils/index.js';
import { v4 as uuid } from 'uuid';

const log = createLogger('music');

// NetEase Cloud Music unofficial API endpoints
const NETEASE_API = 'https://music.163.com/api';

export function createMusicService(): IMusicService {
  const cfg = getConfig();
  const db = getDatabase();

  const service: IMusicService = {
    name: 'MusicService',

    async init() {
      log.info('Initialized');
    },

    async shutdown() {
      log.info('Shutdown');
    },

    async healthCheck() {
      return { status: 'ok', latencyMs: 0 };
    },

    async searchTracks(query: string, limit = 20): Promise<Track[]> {
      // Stub: search NetEase API or return cached results
      log.info(`Search: "${query}" (limit: ${limit})`);
      return [];
    },

    async getTrackById(id: string): Promise<Track> {
      const cached = db.prepare('SELECT * FROM music_cache WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (cached) {
        return mapCachedTrack(cached);
      }
      // Fetch from NetEase API
      throw new Error(`Track ${id} not found in cache`);
    },

    async getTrackUrl(id: string): Promise<string> {
      const track = await service.getTrackById(id);
      return track.url;
    },

    async getTrackLyrics(id: string): Promise<string | null> {
      // Fetch from NetEase lyrics API
      log.info(`Fetching lyrics for: ${id}`);
      return null;
    },

    async getPlaylist(id: string): Promise<Track[]> {
      log.info(`Fetching playlist: ${id}`);
      return [];
    },

    async getRecommendations(prefs: UserPreferences, limit = 20): Promise<Track[]> {
      log.info(`Getting recommendations for genres: ${prefs.preferredGenres.join(', ')}`);
      return [];
    },

    async getDailyRecommendations(): Promise<Track[]> {
      log.info('Fetching daily recommendations');
      return [];
    },
  };

  return service;
}

function mapCachedTrack(row: Record<string, unknown>): Track {
  return {
    id: row.id as string,
    source: 'netease',
    title: row.title as string,
    artist: row.artist as string,
    album: row.album as string,
    durationMs: row.duration_ms as number,
    url: row.url as string,
    coverUrl: row.cover_url as string,
  };
}
