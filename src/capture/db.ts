import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { dbFile } from '../config/paths.js';

export type DB = Database.Database;

const dbCache = new Map<string, DB>();

/** Open (and memoize by path) the magnus SQLite database, creating all tables. */
export function openDb(file = dbFile()): DB {
  const existing = dbCache.get(file);
  if (existing) return existing;
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  migrate(db);
  dbCache.set(file, db);
  return db;
}

/** For tests: open a throwaway in-memory db (not cached). */
export function openMemoryDb(): DB {
  const db = new Database(':memory:');
  migrate(db);
  return db;
}

function migrate(db: DB): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ig_queue (
      url TEXT PRIMARY KEY,
      collection TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('reel','post')),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','running','done','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT, run_id TEXT, dataset_id TEXT,
      added_at TEXT DEFAULT CURRENT_TIMESTAMP, completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS tt_queue (
      url TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','running','done','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT, run_id TEXT, dataset_id TEXT,
      added_at TEXT DEFAULT CURRENT_TIMESTAMP, completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS yt_queue (
      url TEXT PRIMARY KEY,
      video_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN ('pending','running','done','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT, transcript_source TEXT,
      added_at TEXT DEFAULT CURRENT_TIMESTAMP, completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS spend_ledger (
      ts TEXT DEFAULT CURRENT_TIMESTAMP,
      usd REAL NOT NULL,
      actor TEXT NOT NULL,
      items INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS download_history (
      ts TEXT DEFAULT CURRENT_TIMESTAMP,
      url TEXT NOT NULL,
      platform TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL
    );
  `);
}
