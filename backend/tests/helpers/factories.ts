import request from 'supertest';
import type { Clock } from '../../src/utils/clock.js';
import type { TestContext } from './testContext.js';

export type TestRole = 'user' | 'admin';

export interface TestAccount {
  id: number;
  email: string;
  password: string;
}

export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre';
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

/** Registers an account and assigns the requested role directly for test setup. */
export async function registerUser(
  testContext: TestContext,
  role: TestRole = 'user',
): Promise<TestAccount> {
  const email = `${role}@example.com`;
  const password = 'correct-horse-battery';
  const response = await request(testContext.app)
    .post('/api/auth/register')
    .send({ name: `${role} account`, email, password })
    .expect(201);
  const id = Number(response.body.user.id);

  if (role === 'admin') {
    testContext.db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', id);
  }

  return { id, email, password };
}

/** Registers and logs in an account, returning its bearer token. */
export async function loginAs(testContext: TestContext, role: TestRole): Promise<string> {
  const account = await registerUser(testContext, role);
  const response = await request(testContext.app)
    .post('/api/auth/login')
    .send({ email: account.email, password: account.password })
    .expect(200);
  return response.body.token as string;
}

/** Builds a valid event payload whose start time is seven days after the injected clock. */
export function buildEventPayload(
  clock: Clock,
  overrides: Partial<EventPayload> = {},
): EventPayload {
  return {
    code: 'ROCK-01',
    name: 'Rock Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(clock.now().getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    price: 499.5,
    seatsAvailable: 100,
    ...overrides,
  };
}
