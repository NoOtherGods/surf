// The database, as statements that are safe to run again.
export const TABLES = [
  'CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, created TEXT NOT NULL, build TEXT NOT NULL, outcome TEXT NOT NULL, ticks INTEGER NOT NULL, body TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS scores (player TEXT NOT NULL, board TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, run TEXT NOT NULL, mode TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (player, board, kind))',
  'CREATE INDEX IF NOT EXISTS ranked ON scores (board, kind, value)',
  'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)',
];
/** Columns runs has gained. owner marks runs sent with the private code. */
export const COLUMNS = { player: 'TEXT', map: 'TEXT', owner: 'INTEGER NOT NULL DEFAULT 1' };
export const INDEXES = ['CREATE INDEX IF NOT EXISTS recent ON runs (owner, created)', 'CREATE INDEX IF NOT EXISTS by_player ON runs (player)'];
