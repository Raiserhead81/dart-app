// SQLite (node:sqlite) — Schema additiv, DB-File NUR am Server (nie im rsync-Weg loeschen).
// process.getBuiltinModule: keine Modulauflösung, funktioniert unter Vitest/ESM sauber.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function openDb(path) {
  const dbPath = path || process.env.DART_DB_PATH || join(root, 'server', 'data', 'dart.db');
  if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      pass_hash TEXT NOT NULL,
      friend_code TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      friend_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL,
      UNIQUE(user_id, friend_id)
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      guest_id INTEGER NOT NULL REFERENCES users(id),
      config TEXT NOT NULL,
      state TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      winner_id INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS synced_games (
      id TEXT PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      game TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_synced_owner ON synced_games(owner_id, date);
    -- Loeschmarkierung: verhindert, dass ein Geraet geloeschte Spiele per Sync zurueckpusht.
    CREATE TABLE IF NOT EXISTS deleted_games (
      owner_id INTEGER NOT NULL,
      id TEXT NOT NULL,
      deleted_at TEXT NOT NULL,
      PRIMARY KEY (owner_id, id)
    );
    CREATE INDEX IF NOT EXISTS idx_matches_owner ON matches(owner_id, status);
    CREATE INDEX IF NOT EXISTS idx_matches_guest ON matches(guest_id, status);
    CREATE TABLE IF NOT EXISTS diag (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER,
      hell REAL, q REAL, r REAL, cx REAL, cy REAL, rx REAL, ry REAL, rot REAL,
      cal TEXT,
      info TEXT,
      img TEXT,
      created_at TEXT NOT NULL
    );
  `);
  // Bestehende diag-Tabelle nachrusten (Fehler = Spalte existiert schon, ignorieren)
  try { db.exec('ALTER TABLE diag ADD COLUMN img TEXT'); } catch (e) {}
  // KAY 05.12.: E-Mail am Konto (Passwort vergessen) + Reset-Codes
  try { db.exec('ALTER TABLE users ADD COLUMN email TEXT'); } catch (e) {}
  db.exec(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_resets_user ON password_resets(user_id, used);
    -- Einmalige Wiederherstellung einer abgebrochenen lokalen Session per Cloud-Sync
    CREATE TABLE IF NOT EXISTS pending_session_restores (
      id TEXT PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      session_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      delivered_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_restore_owner ON pending_session_restores(owner_id, delivered_at);
  `);
  return db;
}
