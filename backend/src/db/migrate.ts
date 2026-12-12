import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

/** Applies the idempotent database schema. */
export function migrate(db: Database.Database): void {
  db.exec(schema);
}
