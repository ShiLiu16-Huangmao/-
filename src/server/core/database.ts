// ─── Core: Database connection + migration runner ───

import Database from 'better-sqlite3';
import { getConfig } from './config.js';
import { createLogger } from '../../shared/utils/index.js';

const log = createLogger('db');

let db: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (!db) {
    const cfg = getConfig();
    db = new Database(cfg.db.path);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    log.info(`Database opened: ${cfg.db.path}`);
    runMigrations(db);
  }
  return db;
}

export function closeDatabase(): void {
  db?.close();
  db = null;
  log.info('Database closed');
}

function runMigrations(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
      content TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS music_cache (
      id TEXT PRIMARY KEY,
      netease_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      url TEXT NOT NULL,
      cover_url TEXT NOT NULL DEFAULT '',
      cached_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      is_all_day INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'local'
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_timestamp ON conversations(timestamp);
    CREATE INDEX IF NOT EXISTS idx_calendar_start ON calendar_events(start_time);
  `);
  log.info('Migrations complete');
}
