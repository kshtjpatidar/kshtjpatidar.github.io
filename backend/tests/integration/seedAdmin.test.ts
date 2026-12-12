import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedAdmin } from '../../src/scripts/seedAdmin.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

const config = {
  port: 3000,
  databasePath: ':memory:',
  jwtSecret: 'test-secret-that-is-longer-than-32-characters',
  jwtExpiresIn: '1h',
  bcryptCost: 4,
  adminEmail: 'admin@example.com',
  adminPassword: 'admin-password',
  corsOrigin: 'http://localhost:5173',
};

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('seedAdmin', () => {
  it('creates an admin from the configured credentials', async () => {
    await seedAdmin(context().db, config, async (password) => `hashed:${password}`);

    const user = context().db
      .prepare('SELECT email, role, password_hash FROM users WHERE email = ?')
      .get(config.adminEmail) as
      | { email: string; role: string; password_hash: string }
      | undefined;

    expect(user).toEqual({
      email: config.adminEmail,
      role: 'admin',
      password_hash: 'hashed:admin-password',
    });
  });

  it('creates exactly one row when run twice', async () => {
    const hash = async (password: string): Promise<string> => `hashed:${password}`;

    await seedAdmin(context().db, config, hash);
    await seedAdmin(context().db, config, hash);

    const result = context().db
      .prepare('SELECT COUNT(*) AS count FROM users WHERE email = ?')
      .get(config.adminEmail) as { count: number };

    expect(result.count).toBe(1);
  });

  it('does not change or duplicate an existing user with the configured email', async () => {
    context().db.prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      'Existing User',
      'ADMIN@example.com',
      'existing-hash',
      'user',
      '2026-12-14T10:00:00.000Z',
    );

    await seedAdmin(context().db, config, async (password) => `hashed:${password}`);

    const users = context().db
      .prepare('SELECT role, password_hash FROM users WHERE email = ?')
      .all(config.adminEmail) as Array<{ role: string; password_hash: string }>;

    expect(users).toEqual([{ role: 'user', password_hash: 'existing-hash' }]);
  });
});
