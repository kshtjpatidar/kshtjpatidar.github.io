import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

interface BookingSetup {
  eventId: number;
  startsAt: string;
  bookingId: number;
  adminToken: string;
  userToken: string;
}

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

async function createBooking(
  seatsAvailable = 5,
  tickets = 2,
  startOffsetMs = 7 * 24 * 60 * 60 * 1000,
): Promise<BookingSetup> {
  const adminToken = await loginAs(context(), 'admin');
  const startsAt = new Date(context().clock.now().getTime() + startOffsetMs).toISOString();
  const eventResponse = await request(context().app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(buildEventPayload(context().clock, { code: 'CANCEL-EVENT', seatsAvailable, startsAt }))
    .expect(201);
  const eventId = eventResponse.body.event.id as number;
  const userToken = await loginAs(context(), 'user');
  const bookingResponse = await request(context().app)
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', `Bearer ${userToken}`)
    .send({ tickets })
    .expect(201);

  return {
    eventId,
    startsAt,
    bookingId: bookingResponse.body.booking.id as number,
    adminToken,
    userToken,
  };
}

async function loginAnotherUser(): Promise<string> {
  const credentials = {
    name: 'Another User',
    email: 'another@example.com',
    password: 'another-password',
  };
  await request(context().app).post('/api/auth/register').send(credentials).expect(201);
  const response = await request(context().app)
    .post('/api/auth/login')
    .send({ email: credentials.email, password: credentials.password })
    .expect(200);
  return response.body.token as string;
}

function eventSeats(eventId: number): number {
  const row = context().db
    .prepare('SELECT seats_available FROM events WHERE id = ?')
    .get(eventId) as { seats_available: number } | undefined;
  if (!row) {
    throw new Error('Event was not persisted.');
  }
  return row.seats_available;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels an owned booking and returns its seats exactly once', async () => {
    const setup = await createBooking(5, 2);

    const response = await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(200);

    expect(response.body.booking.status).toBe('cancelled');
    expect(response.body.booking.cancelledAt).toBe(context().clock.now().toISOString());
    expect(eventSeats(setup.eventId)).toBe(5);

    const second = await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(409);
    expect(second.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');
    expect(eventSeats(setup.eventId)).toBe(5);
  });

  it('forbids another user and an admin from cancelling the booking', async () => {
    const setup = await createBooking(5, 2);
    const anotherUserToken = await loginAnotherUser();

    for (const authorization of [anotherUserToken, setup.adminToken]) {
      const response = await request(context().app)
        .post(`/api/bookings/${setup.bookingId}/cancel`)
        .set('Authorization', `Bearer ${authorization}`)
        .expect(403);
      expect(response.body.error.code).toBe('FORBIDDEN');
    }

    expect(eventSeats(setup.eventId)).toBe(3);
    const booking = context().db
      .prepare('SELECT status FROM bookings WHERE id = ?')
      .get(setup.bookingId) as { status: string };
    expect(booking.status).toBe('confirmed');
  });

  it('returns 401, 404, and 400 for missing auth, unknown id, and non-integer id', async () => {
    const setup = await createBooking();

    await request(context().app)
      .post('/api/bookings/999/cancel')
      .expect(401);

    const unknown = await request(context().app)
      .post('/api/bookings/999/cancel')
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(404);
    expect(unknown.body.error.code).toBe('BOOKING_NOT_FOUND');

    await request(context().app)
      .post('/api/bookings/not-an-id/cancel')
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(400);
  });

  it('rejects cancellation at and after the event start time', async () => {
    const setup = await createBooking(5, 2, 30 * 60 * 1000);
    context().clock.set(new Date(setup.startsAt));

    const atStart = await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(409);
    expect(atStart.body.error.code).toBe('CANCELLATION_CLOSED');

    context().clock.advance(1);
    const afterStart = await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(409);
    expect(afterStart.body.error.code).toBe('CANCELLATION_CLOSED');
    expect(eventSeats(setup.eventId)).toBe(3);

    const booking = context().db
      .prepare('SELECT status FROM bookings WHERE id = ?')
      .get(setup.bookingId) as { status: string };
    expect(booking.status).toBe('confirmed');
  });

  it('can be cancelled and rebooked without losing seat consistency', async () => {
    const setup = await createBooking(2, 2);
    await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(200);

    const rebooking = await request(context().app)
      .post(`/api/events/${setup.eventId}/book`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .send({ tickets: 2 })
      .expect(201);

    expect(rebooking.body.booking.status).toBe('confirmed');
    expect(eventSeats(setup.eventId)).toBe(0);
    const statuses = context().db
      .prepare('SELECT status FROM bookings WHERE event_id = ? ORDER BY id')
      .all(setup.eventId) as Array<{ status: string }>;
    expect(statuses.map((booking) => booking.status)).toEqual(['cancelled', 'confirmed']);
  });

  it('rolls back cancellation if returning seats fails', async () => {
    const setup = await createBooking(5, 2);
    context().db.exec(
      `CREATE TRIGGER reject_seat_return
       BEFORE UPDATE OF seats_available ON events
       WHEN NEW.seats_available > OLD.seats_available
       BEGIN
         SELECT RAISE(ABORT, 'forced seat return failure');
       END;`,
    );

    await request(context().app)
      .post(`/api/bookings/${setup.bookingId}/cancel`)
      .set('Authorization', `Bearer ${setup.userToken}`)
      .expect(500);

    expect(eventSeats(setup.eventId)).toBe(3);
    const booking = context().db
      .prepare('SELECT status FROM bookings WHERE id = ?')
      .get(setup.bookingId) as { status: string };
    expect(booking.status).toBe('confirmed');
  });
});
