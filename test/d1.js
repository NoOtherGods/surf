// Enough of Cloudflare's D1 to run the worker's real SQL on this machine.
import { DatabaseSync } from 'node:sqlite';
import { COLUMNS, INDEXES, TABLES } from '../worker/schema.js';

export function d1() {
  const db = new DatabaseSync(':memory:');
  for (const sql of TABLES) db.exec(sql);
  for (const [name, type] of Object.entries(COLUMNS)) db.exec(`ALTER TABLE runs ADD COLUMN ${name} ${type}`);
  for (const sql of INDEXES) db.exec(sql);
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => db.prepare(sql).run(...args),
  });
  return { prepare, db };
}
