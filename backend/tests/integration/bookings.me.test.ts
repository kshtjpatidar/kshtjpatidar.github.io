import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

interface CreatedEvent {
  id: number;
  startsAt: string;
}

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

async function createEvent(adminToken: string, code: string, startsAt?: string): Promise<CreatedEvent> {
  const response = await request(context().app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(buildEventPayload(context().clock, {
      code,
      ...(startsAt ? { startsAt } : {}),
    }))
    .expect(201);
  return response.body.event as CreatedEvent;
}

async function registerOtherUser(): Promise<string> {
  const credentials = {
    name: 'Other User',
    email: 'other@example.com',
    password: 'another-password',
  };
  await request(context().app).post('/api/auth/register').send(credentials).expect(201);
  const response = await request(context().app)
    .post('/api/auth/login')
    .send({ email: credentials.email, password: credentials.password })
    .expect(200);
  return response.body.token as string;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('GET /api/bookings/me', () => {
  it('returns an empty array for a user without bookings', async () => {
    const userToken = await loginAs(context(), 'user');

    const response = await request(context().app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.bookings).toEqual([]);
  });

  it('returns owned bookings newest first, including cancelled items with event details', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const userToken = await loginAs(context(), 'user');
    const firstEvent = await createEvent(adminToken, 'ME-FIRST');
    const secondEvent = await createEvent(adminToken, 'ME-SECOND');
    const firstBooking = await request(context().app)
      .post(`/api/events/${firstEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(201);
    context().clock.advance(1000);
    const secondBooking = await request(context().app)
      .post(`/api/events/${secondEvent.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);
    await request(context().app)
      .post(`/api/bookings/${firstBooking.body.booking.id as number}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    const response = await request(context().app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);
    const bookings = response.body.bookings as Array<{
      id: number;
      eventId: number;
      tickets: number;
      totalPrice: number;
      bookedAt: string;
      status: string;
      cancelledAt: string | null;
      canCancel: boolean;
      event: { id: number; code: string; name: string; venue: string; startsAt: string };
    }>;

    expect(bookings.map((booking) => booking.id)).toEqual([
      secondBooking.body.booking.id,
      firstBooking.body.booking.id,
    ]);
    expect(bookings[0]).toMatchObject({
      eventId: secondEvent.id,
      tickets: 1,
      status: 'confirmed',
      canCancel: true,
      event: { id: secondEvent.id, code: 'ME-SECOND' },
    });
    expect(bookings[1]).toMatchObject({
      eventId: firstEvent.id,
      tickets: 2,
      status: 'cancelled',
      canCancel: false,
      event: { id: firstEvent.id, code: 'ME-FIRST' },
    });
    expect(bookings[1].cancelledAt).toBe(context().clock.now().toISOString());
  });

  it('never returns another user’s bookings', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const ownerToken = await loginAs(context(), 'user');
    const event = await createEvent(adminToken, 'PRIVATE-BOOKING');
    await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ tickets: 1 })
      .expect(201);
    const otherToken = await registerOtherUser();

    const response = await request(context().app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);

    expect(response.body.bookings).toEqual([]);
  });

  it('computes canCancel as false at the event start time', async () => {
    const adminToken = await loginAs(context(), 'admin');
    const userToken = await loginAs(context(), 'user');
    const startsAt = new Date(context().clock.now().getTime() + 30 * 60 * 1000).toISOString();
    const event = await createEvent(adminToken, 'START-TIME-BOOKING', startsAt);
    await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(201);
    context().clock.set(new Date(startsAt));

    const response = await request(context().app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.bookings[0].status).toBe('confirmed');
    expect(response.body.bookings[0].canCancel).toBe(false);
  });
});
