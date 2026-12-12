import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildEventPayload, loginAs, type EventPayload } from '../helpers/factories.js';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

interface EventView {
  id: number;
  code: string;
  name: string;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

let testContext: TestContext | undefined;
let adminToken: string | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

function token(): string {
  if (!adminToken) {
    throw new Error('Admin token was not initialized.');
  }
  return adminToken;
}

async function createEvent(overrides: Partial<EventPayload> = {}): Promise<EventView> {
  const response = await request(context().app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token()}`)
    .send(buildEventPayload(context().clock, overrides))
    .expect(201);
  return response.body.event as EventView;
}

function insertEventDirectly(event: {
  code: string;
  name: string;
  venue: string;
  category: EventPayload['category'];
  startsAt: string;
  priceMinor?: number;
  seatsAvailable?: number;
}): number {
  const now = context().clock.now().toISOString();
  const result = context().db.prepare(
    `INSERT INTO events
      (code, name, venue, category, starts_at, price_minor, seats_available, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    event.code,
    event.name,
    event.venue,
    event.category,
    event.startsAt,
    event.priceMinor ?? 1000,
    event.seatsAvailable ?? 5,
    now,
    now,
  );
  return Number(result.lastInsertRowid);
}

async function seedSearchEvents(): Promise<{ first: EventView; second: EventView; third: EventView }> {
  const now = context().clock.now().getTime();
  const firstStart = new Date(now + 24 * 60 * 60 * 1000).toISOString();
  const secondStart = new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString();
  const thirdStart = new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString();

  const first = await createEvent({
    code: 'ROCK-FEST',
    name: 'Rock Fest',
    venue: 'City Arena',
    category: 'concert',
    startsAt: firstStart,
    price: 10.25,
  });
  const second = await createEvent({
    code: 'QUIET-NIGHT',
    name: 'Quiet Night',
    venue: 'Grand Hall',
    category: 'theatre',
    startsAt: secondStart,
    price: 20,
    seatsAvailable: 0,
  });
  const third = await createEvent({
    code: 'ROCK-GAME',
    name: 'Rock Game',
    venue: 'City Arena',
    category: 'sports',
    startsAt: thirdStart,
    price: 30,
  });

  return { first, second, third };
}

beforeEach(async () => {
  testContext = createTestContext();
  adminToken = await loginAs(context(), 'admin');
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
  adminToken = undefined;
});

describe('GET /api/events', () => {
  it('requires authentication', async () => {
    await request(context().app).get('/api/events').expect(401);
  });

  it('returns upcoming events sorted by start time, including sold-out events', async () => {
    const later = new Date(context().clock.now().getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const earlier = new Date(context().clock.now().getTime() + 24 * 60 * 60 * 1000).toISOString();
    await createEvent({ code: 'LATER', startsAt: later, seatsAvailable: 0 });
    await createEvent({ code: 'EARLIER', startsAt: earlier });
    insertEventDirectly({
      code: 'AT-NOW',
      name: 'Starts Now',
      venue: 'Clock Hall',
      category: 'concert',
      startsAt: context().clock.now().toISOString(),
    });

    const response = await request(context().app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);
    const events = response.body.events as EventView[];

    expect(events.map((event) => event.code)).toEqual(['EARLIER', 'LATER']);
    expect(events.find((event) => event.code === 'LATER')?.seatsAvailable).toBe(0);
  });

  it('removes an event when the fake clock reaches its start time', async () => {
    const startsAt = new Date(context().clock.now().getTime() + 1000).toISOString();
    const event = await createEvent({ code: 'CLOCK-TEST', startsAt });

    const before = await request(context().app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);
    expect((before.body.events as EventView[]).map((item) => item.id)).toContain(event.id);

    context().clock.advance(1000);
    const after = await request(context().app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect((after.body.events as EventView[]).map((item) => item.id)).not.toContain(event.id);
  });
});

describe('GET /api/events/search', () => {
  it.each([
    { label: 'case-insensitive name query', filters: { q: 'rOcK' }, expected: ['ROCK-FEST', 'ROCK-GAME'] },
    { label: 'case-insensitive venue query', filters: { venue: 'city arena' }, expected: ['ROCK-FEST', 'ROCK-GAME'] },
    { label: 'exact category', filters: { category: 'theatre' }, expected: ['QUIET-NIGHT'] },
    { label: 'inclusive date range', filters: { dateFrom: '$secondStart', dateTo: '$secondStart' }, expected: ['QUIET-NIGHT'] },
    { label: 'inclusive price range', filters: { minPrice: '20', maxPrice: '20' }, expected: ['QUIET-NIGHT'] },
    {
      label: 'all five filters combined',
      filters: {
        q: 'rock',
        venue: 'CITY arena',
        category: 'concert',
        dateFrom: '$firstStart',
        dateTo: '$firstStart',
        minPrice: '10.25',
        maxPrice: '10.25',
      },
      expected: ['ROCK-FEST'],
    },
  ])('applies $label', async ({ filters, expected }) => {
    const { first, second } = await seedSearchEvents();
    const query = Object.fromEntries(
      Object.entries(filters).map(([key, value]) => {
        if (value === '$firstStart') return [key, first.startsAt];
        if (value === '$secondStart') return [key, second.startsAt];
        return [key, value];
      }),
    );

    const response = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query(query)
      .expect(200);

    expect((response.body.events as EventView[]).map((event) => event.code)).toEqual(expected);
  });

  it('returns 400 for invalid category, date range, and price range', async () => {
    const invalidCategory = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ category: 'festival' })
      .expect(400);
    expect(invalidCategory.body.error.code).toBe('VALIDATION_ERROR');

    const invalidDate = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ dateFrom: 'not-a-date' })
      .expect(400);
    expect(invalidDate.body.error.code).toBe('VALIDATION_ERROR');

    const reversedDates = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ dateFrom: '2026-12-20', dateTo: '2026-12-19' })
      .expect(400);
    expect(reversedDates.body.error.code).toBe('VALIDATION_ERROR');

    const reversedPrices = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ minPrice: '30', maxPrice: '20' })
      .expect(400);
    expect(reversedPrices.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('treats percent as a literal LIKE character', async () => {
    await seedSearchEvents();
    await createEvent({ code: 'PERCENT', name: '100% Real Show' });

    const response = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ q: '%' })
      .expect(200);

    expect((response.body.events as EventView[]).map((event) => event.code)).toEqual(['PERCENT']);
  });

  it('does not execute SQL from a search term', async () => {
    await seedSearchEvents();

    const response = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .query({ q: "'; DROP TABLE events;--" })
      .expect(200);

    expect(response.body.events).toEqual([]);
    const table = context().db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'events'")
      .get() as { name: string } | undefined;
    expect(table?.name).toBe('events');
  });

  it('registers /search as a route and supports an empty filter set', async () => {
    await seedSearchEvents();

    const response = await request(context().app)
      .get('/api/events/search')
      .set('Authorization', `Bearer ${token()}`)
      .expect(200);

    expect((response.body.events as EventView[]).length).toBe(3);
  });
});
