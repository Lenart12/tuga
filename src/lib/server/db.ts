import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = process.env.DATA_DIR ?? 'data';
export const PHOTO_DIR = path.join(DATA_DIR, 'slike');
export const INCIDENT_DIR = path.join(DATA_DIR, 'incidenti');
fs.mkdirSync(PHOTO_DIR, { recursive: true });
fs.mkdirSync(INCIDENT_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'tuga.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 3000;

  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, emoji TEXT NOT NULL,
    email TEXT UNIQUE, is_guest INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, host_id TEXT NOT NULL,
    tv_code TEXT NOT NULL UNIQUE, tv_photos INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS members (
    room_id TEXT NOT NULL, player_id TEXT NOT NULL, joined INTEGER NOT NULL,
    PRIMARY KEY (room_id, player_id)
  );
  CREATE INDEX IF NOT EXISTS members_player ON members (player_id);
  -- Every party has its own menu.
  CREATE TABLE IF NOT EXISTS menu (
    id TEXT PRIMARY KEY, room_id TEXT NOT NULL, added_by TEXT, name TEXT NOT NULL, emoji TEXT NOT NULL,
    abv REAL NOT NULL, mixer TEXT, ratio TEXT, ml REAL NOT NULL,
    at_once INTEGER NOT NULL DEFAULT 0, removed INTEGER NOT NULL DEFAULT 0, changed INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS menu_room ON menu (room_id);
  CREATE INDEX IF NOT EXISTS menu_added_by ON menu (added_by);
  CREATE TABLE IF NOT EXISTS drinks (
    id TEXT PRIMARY KEY, room_id TEXT NOT NULL, player_id TEXT NOT NULL, logged_by TEXT NOT NULL,
    name TEXT NOT NULL, emoji TEXT NOT NULL, ml REAL NOT NULL, abv REAL NOT NULL, mix TEXT,
    photo TEXT, ts INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, barman TEXT
  );
  CREATE INDEX IF NOT EXISTS drinks_room ON drinks (room_id, ts);
  CREATE INDEX IF NOT EXISTS drinks_player ON drinks (player_id);
  CREATE INDEX IF NOT EXISTS drinks_logged ON drinks (logged_by);
  CREATE INDEX IF NOT EXISTS drinks_photo ON drinks (photo);
  -- ts is 0 until the incident is published, which for one with a video is after the upload.
  -- raw is the uploaded video while it waits to be compressed, raw_tries how many times that was started.
  CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY, room_id TEXT NOT NULL, player_id TEXT NOT NULL, text TEXT NOT NULL,
    media TEXT, media_type TEXT, size INTEGER NOT NULL DEFAULT 0, raw TEXT, raw_tries INTEGER NOT NULL DEFAULT 0,
    ts INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS incidents_room ON incidents (room_id, ts);
  CREATE INDEX IF NOT EXISTS incidents_media ON incidents (media);
  CREATE TABLE IF NOT EXISTS drivers (
    room_id TEXT NOT NULL, player_id TEXT NOT NULL, since INTEGER NOT NULL, until INTEGER
  );
  CREATE INDEX IF NOT EXISTS drivers_player ON drivers (player_id);
  CREATE TABLE IF NOT EXISTS pins (
    email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL
  );
`);

// CREATE TABLE IF NOT EXISTS leaves an existing table as it is, so a column added after the first party needs its own step.
const has_column = (table: string, column: string) =>
  db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, column) !== undefined;
if (!has_column('drinks', 'barman')) db.exec('ALTER TABLE drinks ADD COLUMN barman TEXT');
db.exec('CREATE INDEX IF NOT EXISTS drinks_barman ON drinks (barman)');

export const all = <T>(sql: string, ...args: SQLInputValue[]) => db.prepare(sql).all(...args) as T[];
export const get = <T>(sql: string, ...args: SQLInputValue[]) => db.prepare(sql).get(...args) as T | undefined;
export const run = (sql: string, ...args: SQLInputValue[]) => db.prepare(sql).run(...args);

export function transaction<T>(work: () => T): T {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
