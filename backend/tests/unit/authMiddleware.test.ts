import express, { type Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authenticate, requireAdmin } from '../../src/middleware/auth.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

const jwtSecret = 'test-secret-that-is-longer-than-32-characters';

let testContext: TestContext | undefined;
let testApp: Express | undefined;

function application(): Express {
  if (!testApp) {
    throw new Error('Test app was not initialized.');
  }
  return testApp;
}

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

function signToken(role: 'user' | 'admin', secret = jwtSecret, expiresInSeconds = 3600): string {
  const issuedAt = Math.floor(context().clock.now().getTime() / 1000);
  return jwt.sign(
    { role, iat: issuedAt },
    secret,
    { subject: '42', expiresIn: expiresInSeconds, algorithm: 'HS256' },
  );
}

function mountRoutes(): void {
  const app = express();
  const auth = authenticate({ jwtSecret, clock: context().clock });
  app.get('/test/protected', auth, (request, response) => {
    response.json({ user: request.user });
  });
  app.get('/test/admin', auth, requireAdmin, (_request, response) => {
    response.status(204).end();
  });
  app.use(errorHandler);
  testApp = app;
}

beforeEach(() => {
  testContext = createTestContext();
  mountRoutes();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
  testApp = undefined;
});

describe('authenticate middleware', () => {
  it.each([
    { label: 'missing authorization header', authorization: undefined },
    { label: 'wrong authorization scheme', authorization: 'Basic abc.def.ghi' },
    { label: 'garbage token', authorization: 'Bearer not-a-jwt' },
  ])('returns UNAUTHENTICATED for $label', async ({ authorization }) => {
    const testRequest = request(application()).get('/test/protected');
    if (authorization) {
      testRequest.set('Authorization', authorization);
    }

    const response = await testRequest.expect(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token signed with a different secret', async () => {
    const token = signToken('user', 'another-secret-that-is-long-enough');
    const response = await request(application())
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects an expired token using the injected clock', async () => {
    const token = signToken('user', jwtSecret, 1);
    context().clock.advance(2000);

    const response = await request(application())
      .get('/test/protected')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('sets req.user from a valid token', async () => {
    const response = await request(application())
      .get('/test/protected')
      .set('Authorization', `Bearer ${signToken('user')}`)
      .expect(200);

    expect(response.body.user).toEqual({ id: 42, role: 'user' });
  });
});

describe('requireAdmin middleware', () => {
  it('returns FORBIDDEN for an authenticated user', async () => {
    const response = await request(application())
      .get('/test/admin')
      .set('Authorization', `Bearer ${signToken('user')}`)
      .expect(403);

    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows an admin through', async () => {
    await request(application())
      .get('/test/admin')
      .set('Authorization', `Bearer ${signToken('admin')}`)
      .expect(204);
  });
});
