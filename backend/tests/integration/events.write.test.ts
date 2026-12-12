import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs, registerUser, type EventPayload } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

function buildUpdatePayload(overrides: Partial<EventPayload> = {}): Omit<EventPayload, 'seatsAvailable'> {
  const payload = buildEventPayload(context().clock, overrides);
  return {
    code: payload.code,
    name: payload.name,
    venue: payload.venue,
    category: payload.category,
    startsAt: payload.startsAt,
    price: payload.price,
  };
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('POST /api/events', () => {
  it('creates an event for an admin and stores its code trimmed and uppercase', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const payload = buildEventPayload(context().clock, { code: '  rock-01  ' });

    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201);

    expect(response.body.event).toMatchObject({
      code: 'ROCK-01',
      name: payload.name,
      venue: payload.venue,
      category: payload.category,
      startsAt: payload.startsAt,
      price: payload.price,
      seatsAvailable: payload.seatsAvailable,
    });
    expect(response.body.event.id).toEqual(expect.any(Number));
    expect(response.body.event.createdAt).toBe(response.body.event.updatedAt);
  });

  it('requires authentication and admin role', async () => {
    const payload = buildEventPayload(context().clock);
    await request(context().app).post('/api/events').send(payload).expect(401);

    const userToken = await loginAs(context(), 'user');
    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(payload)
      .expect(403);

    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  const invalidPayloads: Array<{ label: string; overrides: Partial<EventPayload> }> = [
    { label: 'blank name', overrides: { name: '   ' } },
    { label: 'blank venue', overrides: { venue: '   ' } },
    { label: 'blank code', overrides: { code: '   ' } },
    { label: 'invalid category', overrides: { category: 'festival' as EventPayload['category'] } },
    { label: 'invalid start timestamp', overrides: { startsAt: 'next Friday' } },
    { label: 'negative price', overrides: { price: -1 } },
    { label: 'non-finite price', overrides: { price: Number.NaN } },
    { label: 'price with more than two decimals', overrides: { price: 1.234 } },
    { label: 'negative seats', overrides: { seatsAvailable: -1 } },
    { label: 'fractional seats', overrides: { seatsAvailable: 1.5 } },
  ];

  it.each(invalidPayloads)('rejects $label', async ({ overrides }) => {
    const adminToken = await loginAs(context(), 'admin');
    const payload = buildEventPayload(context().clock, overrides);

    await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(400);
  });

  it('rejects an event that starts at the current fake time', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const payload = buildEventPayload(context().clock, {
      startsAt: context().clock.now().toISOString(),
    });

    await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(400);
  });

  it('rejects duplicate event codes case-insensitively without creating a row', async () => {
    const adminToken = await loginAs(context(), 'admin');
    await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(buildEventPayload(context().clock, { code: 'rock-01' }))
      .expect(201);

    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(buildEventPayload(context().clock, { code: 'ROCK-01' }))
      .expect(409);

    expect(response.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    expect(response.body.error.message).toContain('ROCK-01');
    const rows = context().db.prepare('SELECT COUNT(*) AS count FROM events').get() as { count: number };
    expect(rows.count).toBe(1);
  });
});

describe('PUT /api/events/:id', () => {
  async function createEvent(): Promise<{ token: string; eventId: number; createdAt: string; updatedAt: string }> {
    const token = await loginAs(context(), 'admin');
    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(buildEventPayload(context().clock))
      .expect(201);
    return {
      token,
      eventId: response.body.event.id as number,
      createdAt: response.body.event.createdAt as string,
      updatedAt: response.body.event.updatedAt as string,
    };
  }

  it('updates event details without changing createdAt', async () => {
    const initial = await createEvent();
    context().clock.advance(1000);
    const payload = buildUpdatePayload({
      code: 'NEW-CODE',
      name: 'Updated Concert',
      price: 600,
    });

    const response = await request(context().app)
      .put(`/api/events/${initial.eventId}`)
      .set('Authorization', `Bearer ${initial.token}`)
      .send(payload)
      .expect(200);

    expect(response.body.event.createdAt).toBe(initial.createdAt);
    expect(response.body.event.updatedAt).not.toBe(initial.updatedAt);
    expect(response.body.event).toMatchObject({ code: 'NEW-CODE', name: 'Updated Concert', price: 600 });
  });

  it('returns 404 for an unknown event id', async () => {
    const token = await loginAs(context(), 'admin');

    await request(context().app)
      .put('/api/events/999')
      .set('Authorization', `Bearer ${token}`)
      .send(buildUpdatePayload())
      .expect(404);
  });

  it('rejects a code owned by another event but allows its own code', async () => {
    const first = await createEvent();
    const secondResponse = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${first.token}`)
      .send(buildEventPayload(context().clock, { code: 'SECOND-CODE' }))
      .expect(201);
    const secondId = secondResponse.body.event.id as number;

    const duplicate = await request(context().app)
      .put(`/api/events/${secondId}`)
      .set('Authorization', `Bearer ${first.token}`)
      .send(buildUpdatePayload({ code: 'ROCK-01' }))
      .expect(409);
    expect(duplicate.body.error.code).toBe('DUPLICATE_EVENT_CODE');

    await request(context().app)
      .put(`/api/events/${secondId}`)
      .set('Authorization', `Bearer ${first.token}`)
      .send(buildUpdatePayload({ code: 'SECOND-CODE' }))
      .expect(200);
  });

  it('rejects seatsAvailable in an update body', async () => {
    const initial = await createEvent();

    await request(context().app)
      .put(`/api/events/${initial.eventId}`)
      .set('Authorization', `Bearer ${initial.token}`)
      .send(buildEventPayload(context().clock, { seatsAvailable: 500 }))
      .expect(400);
  });
});

describe('DELETE /api/events/:id', () => {
  it('deletes an event and returns 204', async () => {
    const token = await loginAs(context(), 'admin');
    const response = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(buildEventPayload(context().clock))
      .expect(201);

    await request(context().app)
      .delete(`/api/events/${response.body.event.id as number}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
  });

  it('returns 404 for an unknown event id', async () => {
    const token = await loginAs(context(), 'admin');

    await request(context().app)
      .delete('/api/events/999')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('rejects deletion when a booking row references the event', async () => {
    const token = await loginAs(context(), 'admin');
    const eventResponse = await request(context().app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(buildEventPayload(context().clock))
      .expect(201);
    const eventId = eventResponse.body.event.id as number;
    const user = await registerUser(context());

    context().db.prepare(
      `INSERT INTO bookings (user_id, event_id, tickets, total_price_minor, booked_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(user.id, eventId, 1, 49950, context().clock.now().toISOString());

    const response = await request(context().app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409);

    expect(response.body.error.code).toBe('EVENT_HAS_BOOKINGS');
  });
});
