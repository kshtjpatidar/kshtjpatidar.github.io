import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EnvironmentConfig } from '../../src/config/env.js';
import { ERROR_CODES } from '../../src/domain/errorCodes.js';
import { UserRepository } from '../../src/repositories/userRepository.js';
import { AuthService } from '../../src/services/authService.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

const jwtSecret = 'test-secret-that-is-longer-than-32-characters';
const config: EnvironmentConfig = {
  port: 3000,
  databasePath: ':memory:',
  jwtSecret,
  jwtExpiresIn: '1h',
  bcryptCost: 4,
  adminEmail: 'admin@example.com',
  adminPassword: 'not-a-real-password',
  corsOrigin: 'http://localhost:5173',
};

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

function caughtError(operation: () => unknown): unknown {
  try {
    operation();
  } catch (error) {
    return error;
  }
  return undefined;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('AuthService', () => {
  it('maps an insert-time unique-email collision to EMAIL_TAKEN without persisting a row', async () => {
    context().db.exec(
      `CREATE TRIGGER insert_competing_user
       BEFORE INSERT ON users
       WHEN NEW.email = 'race@example.com'
       BEGIN
         INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES ('Concurrent user', NEW.email, 'existing-hash', 'user', NEW.created_at);
       END;`,
    );
    const service = new AuthService(new UserRepository(context().db), context().clock, config);

    await expect(service.register({
      name: 'Racing User',
      email: 'race@example.com',
      password: 'correct-horse-battery',
    })).rejects.toMatchObject({
      status: 409,
      code: ERROR_CODES.EMAIL_TAKEN,
    });

    const users = context().db.prepare(
      'SELECT COUNT(*) AS count FROM users WHERE email = ?',
    ).get('race@example.com') as { count: number };
    expect(users.count).toBe(0);
  });

  it('rethrows unexpected persistence failures instead of reporting EMAIL_TAKEN', async () => {
    context().db.exec(
      `CREATE TRIGGER reject_user_insert
       BEFORE INSERT ON users
       WHEN NEW.email = 'failure@example.com'
       BEGIN
         SELECT RAISE(ABORT, 'forced non-unique failure');
       END;`,
    );
    const service = new AuthService(new UserRepository(context().db), context().clock, config);

    await expect(service.register({
      name: 'Failure User',
      email: 'failure@example.com',
      password: 'correct-horse-battery',
    })).rejects.toMatchObject({ message: 'forced non-unique failure' });
  });

  it('rejects a correctly signed token without a subject', () => {
    const issuedAt = Math.floor(context().clock.now().getTime() / 1000);
    const token = jwt.sign(
      { role: 'user', iat: issuedAt },
      jwtSecret,
      { expiresIn: '1h', algorithm: 'HS256' },
    );

    expect(caughtError(() => AuthService.verifyToken(token, jwtSecret, context().clock)))
      .toMatchObject({ status: 401, code: ERROR_CODES.UNAUTHENTICATED });
  });

  it('rejects a correctly signed token with an unsupported role', () => {
    const issuedAt = Math.floor(context().clock.now().getTime() / 1000);
    const token = jwt.sign(
      { role: 'organizer', iat: issuedAt },
      jwtSecret,
      { subject: '42', expiresIn: '1h', algorithm: 'HS256' },
    );

    expect(caughtError(() => AuthService.verifyToken(token, jwtSecret, context().clock)))
      .toMatchObject({ status: 401, code: ERROR_CODES.UNAUTHENTICATED });
  });
});
