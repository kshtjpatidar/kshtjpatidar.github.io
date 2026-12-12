import { describe, expect, it } from 'vitest';
import type { EventRecord } from '../../src/domain/event.js';
import { ERROR_CODES } from '../../src/domain/errorCodes.js';
import type { EventRepository } from '../../src/repositories/eventRepository.js';
import { EventService } from '../../src/services/eventService.js';
import { FakeClock } from '../helpers/fakeClock.js';

function repository(overrides: Partial<EventRepository> = {}): EventRepository {
  return {
    create: (event) => ({ id: 1, ...event }),
    findById: () => undefined,
    update: () => undefined,
    addSeats: () => undefined,
    delete: () => false,
    hasBookings: () => false,
    listUpcoming: () => [],
    search: () => [],
    ...overrides,
  };
}

function eventRecord(clock: FakeClock, startsAt = new Date(clock.now().getTime() + 60_000).toISOString()): EventRecord {
  const now = clock.now().toISOString();
  return {
    id: 1,
    code: 'RACE-EVENT',
    name: 'Race Event',
    venue: 'Test Venue',
    category: 'concert',
    startsAt,
    priceMinor: 1000,
    seatsAvailable: 0,
    createdAt: now,
    updatedAt: now,
  };
}

function caughtError(operation: () => unknown): unknown {
  try {
    operation();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('EventService guarded persistence races', () => {
  it('rejects adding seats when the event starts after the initial read', () => {
    const clock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    const upcoming = eventRecord(clock);
    const started = eventRecord(clock, clock.now().toISOString());
    let lookupCount = 0;
    const events = repository({
      findById: () => {
        lookupCount += 1;
        return lookupCount === 1 ? upcoming : started;
      },
    });

    expect(caughtError(() => new EventService(events, clock).addSeats(1, 5)))
      .toMatchObject({ status: 409, code: ERROR_CODES.EVENT_ALREADY_STARTED });
  });

  it('reports an event deleted before the guarded seat update completes', () => {
    const clock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    const upcoming = eventRecord(clock);
    let lookupCount = 0;
    const events = repository({
      findById: () => {
        lookupCount += 1;
        return lookupCount === 1 ? upcoming : undefined;
      },
    });

    expect(caughtError(() => new EventService(events, clock).addSeats(1, 5)))
      .toMatchObject({ status: 404, code: ERROR_CODES.EVENT_NOT_FOUND });
  });

  it('does not report success when a guarded seat update changes no future event', () => {
    const clock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    const upcoming = eventRecord(clock);
    const events = repository({ findById: () => upcoming });

    expect(caughtError(() => new EventService(events, clock).addSeats(1, 5)))
      .toMatchObject({ status: 500, code: ERROR_CODES.INTERNAL_SERVER_ERROR });
  });

  it('reports deletion that loses a race after the initial event lookup', () => {
    const clock = new FakeClock(new Date('2026-12-14T10:00:00.000Z'));
    const events = repository({
      findById: () => eventRecord(clock),
      delete: () => false,
    });

    expect(caughtError(() => new EventService(events, clock).delete(1)))
      .toMatchObject({ status: 404, code: ERROR_CODES.EVENT_NOT_FOUND });
  });
});
