import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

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

describe('API error handling and security', () => {
  it('returns a JSON error for an unknown route', async () => {
    const response = await request(context().app)
      .get('/api/unknown-route')
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for malformed JSON', async () => {
    await request(context().app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);
  });

  it('returns 413 when a JSON body exceeds 100kb', async () => {
    await request(context().app)
      .post('/api/auth/login')
      .send({ payload: 'x'.repeat(100 * 1024 + 1) })
      .expect(413);
  });

  it('returns 400 for a non-integer route id', async () => {
    const userToken = await loginAs(context(), 'user');

    await request(context().app)
      .post('/api/bookings/not-an-id/cancel')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(400);
  });

  it('hides unexpected database errors behind a generic 500 response', async () => {
    const adminToken = await loginAs(context(), 'admin');
    context().db.exec(
      `CREATE TRIGGER reject_event_insert
       BEFORE INSERT ON events
       BEGIN
         SELECT RAISE(ABORT, 'Sensitive SQL: SELECT * FROM users');
       END;`,
    );

    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(buildEventPayload(context().clock))
      .expect(500);

    expect(response.body.error.message).toBe('An unexpected error occurred.');
    expect(JSON.stringify(response.body)).not.toContain('Sensitive SQL');
    expect(JSON.stringify(response.body)).not.toContain('SELECT * FROM users');
    expect(JSON.stringify(response.body)).not.toContain('Error:');
  });

  it('includes Helmet security headers', async () => {
    const response = await request(context().app)
      .get('/api/health')
      .expect(200);

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBeDefined();
  });

  it('allows only the configured CORS origin', async () => {
    const allowed = await request(context().app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    const disallowed = await request(context().app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example')
      .expect(200);

    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(disallowed.headers['access-control-allow-origin']).toBeUndefined();
  });
});
