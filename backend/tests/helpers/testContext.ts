import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/db/connection.js';
import { migrate } from '../../src/db/migrate.js';
import { FakeClock } from './fakeClock.js';

export interface TestContext {
  db: Database.Database;
  clock: FakeClock;
  app: ReturnType<typeof createApp>;
  cleanup(): void;
}

/** Creates an isolated file-backed database and app for integration tests. */
export function createTestContext(): TestContext {
  const directory = mkdtempSync(join(tmpdir(), 'event-booking-test-'));
  const databasePath = join(directory, 'events.sqlite');
  const db = connectDatabase(databasePath);

  try {
    migrate(db);
  } catch (error) {
    db.close();
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }

  const clock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
  const app = createApp({
    db,
    clock,
    config: {
      port: 3000,
      databasePath,
      jwtSecret: 'test-secret-that-is-longer-than-32-characters',
      jwtExpiresIn: '1h',
      bcryptCost: 4,
      adminEmail: 'admin@example.com',
      adminPassword: 'not-a-real-password',
      corsOrigin: 'http://localhost:5173',
    },
  });

  return {
    db,
    clock,
    app,
    cleanup(): void {
      db.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
