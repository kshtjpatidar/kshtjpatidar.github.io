import type Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrate } from '../../src/db/migrate.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

function insertUser(db: Database.Database, email = 'user@example.com'): number {
  const result = db.prepare(
    'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
  ).run('Test User', email, 'password-hash', '2026-12-14T10:00:00.000Z');
  return Number(result.lastInsertRowid);
}

function insertEvent(db: Database.Database, code = 'SHOW-1', seatsAvailable = 5): number {
  const result = db.prepare(
    `INSERT INTO events
      (code, name, venue, category, starts_at, price_minor, seats_available, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    code,
    'Test Show',
    'Test Venue',
    'concert',
    '2026-12-15T10:00:00.000Z',
    2500,
    seatsAvailable,
    '2026-12-14T10:00:00.000Z',
    '2026-12-14T10:00:00.000Z',
  );
  return Number(result.lastInsertRowid);
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('database schema', () => {
  it('creates the users, events, and bookings tables', () => {
    const tables = context().db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;

    expect(tables.map((table) => table.name)).toEqual(
      expect.arrayContaining(['users', 'events', 'bookings']),
    );
  });

  it('enforces case-insensitive uniqueness for user email', () => {
    const { db } = context();
    insertUser(db, 'member@example.com');

    expect(() => insertUser(db, 'MEMBER@example.com')).toThrow();
  });

  it('enforces case-insensitive uniqueness for event code', () => {
    const { db } = context();
    insertEvent(db, 'NIGHT-1');

    expect(() => insertEvent(db, 'night-1')).toThrow();
  });

  it('enables SQLite foreign key enforcement', () => {
    const result = context().db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };

    expect(result.foreign_keys).toBe(1);
  });

  it('rejects booking statuses outside confirmed and cancelled', () => {
    const { db } = context();
    const userId = insertUser(db);
    const eventId = insertEvent(db);

    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price_minor, booked_at, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(userId, eventId, 1, 2500, '2026-12-14T10:00:00.000Z', 'pending');
    }).toThrow();
  });

  it('rejects negative event seat counts', () => {
    expect(() => insertEvent(context().db, 'NEGATIVE-SEATS', -1)).toThrow();
  });

  it('rejects bookings with fewer than one ticket', () => {
    const { db } = context();
    const userId = insertUser(db);
    const eventId = insertEvent(db);

    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price_minor, booked_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(userId, eventId, 0, 0, '2026-12-14T10:00:00.000Z');
    }).toThrow();
  });

  it('allows migrations to run more than once', () => {
    const { db } = context();

    expect(() => migrate(db)).not.toThrow();
  });
});
