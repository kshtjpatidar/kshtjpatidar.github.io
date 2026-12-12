import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

interface CreatedEvent {
  id: number;
  startsAt: string;
  price: number;
  seatsAvailable: number;
  adminToken: string;
}

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

async function createEvent(
  seatsAvailable = 10,
  price = 499.99,
  startsAt?: string,
): Promise<CreatedEvent> {
  const adminToken = await loginAs(context(), 'admin');
  const response = await request(context().app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(buildEventPayload(context().clock, {
      code: 'BOOKING-EVENT',
      seatsAvailable,
      price,
      ...(startsAt ? { startsAt } : {}),
    }))
    .expect(201);
  return { ...(response.body.event as Omit<CreatedEvent, 'adminToken'>), adminToken };
}

function eventState(eventId: number): { seatsAvailable: number; bookings: number } {
  const event = context().db
    .prepare('SELECT seats_available FROM events WHERE id = ?')
    .get(eventId) as { seats_available: number } | undefined;
  const bookings = context().db
    .prepare('SELECT COUNT(*) AS count FROM bookings WHERE event_id = ?')
    .get(eventId) as { count: number };

  if (!event) {
    throw new Error('Event was not persisted.');
  }
  return { seatsAvailable: event.seats_available, bookings: bookings.count };
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('POST /api/events/:id/book', () => {
  it('creates a confirmed booking and atomically decrements available seats', async () => {
    const event = await createEvent(10);
    const userToken = await loginAs(context(), 'user');

    const response = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 })
      .expect(201);

    expect(response.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 3,
      totalPrice: 1499.97,
      bookedAt: context().clock.now().toISOString(),
      status: 'confirmed',
    });
    expect(response.body.booking.id).toEqual(expect.any(Number));
    expect(response.body.booking.userId).toEqual(expect.any(Number));
    expect(eventState(event.id)).toEqual({ seatsAvailable: 7, bookings: 1 });
  });

  it('allows an authenticated admin to book tickets', async () => {
    const event = await createEvent();
    const adminToken = event.adminToken;

    const response = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tickets: 1 })
      .expect(201);

    expect(response.body.booking.status).toBe('confirmed');
  });

  it('keeps booking totals unchanged after the event price changes', async () => {
    const event = await createEvent(10, 499.99);
    const adminToken = event.adminToken;
    const userToken = await loginAs(context(), 'user');
    const bookingResponse = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(201);

    await request(context().app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'BOOKING-EVENT',
        name: 'Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        startsAt: event.startsAt,
        price: 1000,
      })
      .expect(200);

    const stored = context().db
      .prepare('SELECT total_price_minor FROM bookings WHERE id = ?')
      .get(bookingResponse.body.booking.id) as { total_price_minor: number };
    expect(stored.total_price_minor).toBe(99998);
  });

  const invalidRequests: Array<{ label: string; body: Record<string, unknown> }> = [
    { label: 'missing tickets', body: {} },
    { label: 'zero tickets', body: { tickets: 0 } },
    { label: 'negative tickets', body: { tickets: -1 } },
    { label: 'fractional tickets', body: { tickets: 1.5 } },
    { label: 'string tickets', body: { tickets: '2' } },
    { label: 'null tickets', body: { tickets: null } },
    { label: 'NaN tickets', body: { tickets: Number.NaN } },
    { label: 'infinite tickets', body: { tickets: Number.POSITIVE_INFINITY } },
    { label: 'unsafe integer tickets', body: { tickets: 1e21 } },
    { label: 'boolean tickets', body: { tickets: true } },
    { label: 'array tickets', body: { tickets: [] } },
  ];

  it.each(invalidRequests)('rejects $label without changing seats or inserting a row', async ({ body }) => {
    const event = await createEvent(5);
    const userToken = await loginAs(context(), 'user');

    const response = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(eventState(event.id)).toEqual({ seatsAvailable: 5, bookings: 0 });
  });

  it('reports remaining seats when the request is too large', async () => {
    const event = await createEvent(4);
    const userToken = await loginAs(context(), 'user');

    const response = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 })
      .expect(409);

    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(response.body.error.message).toContain('4');
    expect(eventState(event.id)).toEqual({ seatsAvailable: 4, bookings: 0 });
  });

  it('allows booking exactly the remaining seats and rejects the next request', async () => {
    const event = await createEvent(3);
    const userToken = await loginAs(context(), 'user');

    await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 })
      .expect(201);
    expect(eventState(event.id).seatsAvailable).toBe(0);

    const response = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    expect(eventState(event.id)).toEqual({ seatsAvailable: 0, bookings: 1 });
  });

  it('rejects booking at and after the event start time', async () => {
    const startsAt = new Date(context().clock.now().getTime() + 30 * 60 * 1000).toISOString();
    const event = await createEvent(4, 499.99, startsAt);
    const userToken = await loginAs(context(), 'user');
    context().clock.set(new Date(event.startsAt));

    const atStart = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(409);
    expect(atStart.body.error.code).toBe('EVENT_ALREADY_STARTED');

    context().clock.advance(1);
    const afterStart = await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(409);
    expect(afterStart.body.error.code).toBe('EVENT_ALREADY_STARTED');
    expect(eventState(event.id)).toEqual({ seatsAvailable: 4, bookings: 0 });
  });

  it('returns 404 for an unknown event and 401 without a token', async () => {
    const userToken = await loginAs(context(), 'user');
    await request(context().app).post('/api/events/999/book').send({ tickets: 1 }).expect(401);

    const response = await request(context().app)
      .post('/api/events/999/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('returns 400 for a non-integer event id', async () => {
    const userToken = await loginAs(context(), 'user');
    const response = await request(context().app)
      .post('/api/events/not-an-id/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rolls back the seat decrement if inserting the booking fails', async () => {
    const event = await createEvent(5);
    const userToken = await loginAs(context(), 'user');
    context().db.exec(
      `CREATE TRIGGER reject_booking_insert
       BEFORE INSERT ON bookings
       BEGIN
         SELECT RAISE(ABORT, 'forced booking insert failure');
       END;`,
    );

    await request(context().app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 })
      .expect(500);

    expect(eventState(event.id)).toEqual({ seatsAvailable: 5, bookings: 0 });
  });

  it('never oversells during 50 sequential booking requests', async () => {
    const event = await createEvent(20);
    const userToken = await loginAs(context(), 'user');
    let confirmedTickets = 0;

    for (let index = 0; index < 50; index += 1) {
      const response = await request(context().app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: (index % 3) + 1 });

      if (response.status === 201) {
        confirmedTickets += response.body.booking.tickets as number;
      } else {
        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
      }
    }

    const state = eventState(event.id);
    expect(confirmedTickets).toBeLessThanOrEqual(20);
    expect(state.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(state.seatsAvailable).toBe(20 - confirmedTickets);
  });
});
