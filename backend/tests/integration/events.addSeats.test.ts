import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

interface CreatedEvent {
  id: number;
  startsAt: string;
  seatsAvailable: number;
}

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

async function createEvent(
  adminToken: string,
  seatsAvailable = 5,
  startsAt?: string,
): Promise<CreatedEvent> {
  const response = await request(context().app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(buildEventPayload(context().clock, {
      code: 'ADD-SEATS-EVENT',
      seatsAvailable,
      ...(startsAt ? { startsAt } : {}),
    }))
    .expect(201);
  return response.body.event as CreatedEvent;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats for an admin', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const event = await createEvent(adminToken, 5);

    const response = await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 7 })
      .expect(200);

    expect(response.body.event.seatsAvailable).toBe(12);
  });

  it.each([
    { label: 'zero', seats: 0 },
    { label: 'negative', seats: -5 },
    { label: 'fractional', seats: 1.5 },
    { label: 'string', seats: '10' },
    { label: 'null', seats: null },
  ])('rejects $label seat additions', async ({ seats }) => {
    const adminToken = await loginAs(context(), 'admin');
    const event = await createEvent(adminToken, 5);

    await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats })
      .expect(400);

    const row = context().db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(5);
  });

  it('requires authentication and admin role', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const event = await createEvent(adminToken);
    await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 1 })
      .expect(401);

    const userToken = await loginAs(context(), 'user');
    const response = await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 1 })
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 for an unknown event', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const response = await request(context().app)
      .post('/api/events/999/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 1 })
      .expect(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('makes a sold-out event bookable again', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const event = await createEvent(adminToken, 0);
    await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 2 })
      .expect(200);
    const userToken = await loginAs(context(), 'user');

    await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(201);

    const row = context().db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(0);
  });

  it('rejects adding seats after the event starts', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const startsAt = new Date(context().clock.now().getTime() + 30 * 60 * 1000).toISOString();
    const event = await createEvent(adminToken, 0, startsAt);
    context().clock.set(new Date(startsAt));

    const response = await request(context().app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 2 })
      .expect(409);

    expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });
});
