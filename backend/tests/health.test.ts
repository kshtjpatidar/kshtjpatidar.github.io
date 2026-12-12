import Database from 'better-sqlite3';
import request from 'supertest';
import { describe, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp({
  db: new Database(':memory:'),
  clock: { now: () => new Date('2026-12-14T10:00:00.000Z') },
  config: {
    port: 3000,
    databasePath: ':memory:',
    jwtSecret: 'test-secret-that-is-longer-than-32-characters',
    jwtExpiresIn: '1h',
    bcryptCost: 10,
    adminEmail: 'admin@example.com',
    adminPassword: 'not-a-real-password',
    corsOrigin: 'http://localhost:5173',
  },
});

describe('GET /api/health', () => {
  it('returns an ok status', async () => {
    await request(app)
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });
});
