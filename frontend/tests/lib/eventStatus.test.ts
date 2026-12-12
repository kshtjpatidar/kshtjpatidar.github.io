import { describe, expect, it } from 'vitest';
import { eventStatus } from '../../src/lib/eventStatus';
import type { Event } from '../../src/types/api';

const now = new Date('2030-01-01T12:00:00.000Z');

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 1,
    code: 'LIVE-1',
    name: 'A Night Live',
    venue: 'North Arena',
    category: 'concert',
    startsAt: '2030-01-02T12:00:00.000Z',
    price: 1250,
    seatsAvailable: 20,
    createdAt: '2029-01-01T12:00:00.000Z',
    updatedAt: '2029-01-01T12:00:00.000Z',
    ...overrides,
  };
}

describe('eventStatus', () => {
  it.each([
    ['future event with seats', makeEvent(), 'available'],
    ['future event without seats', makeEvent({ seatsAvailable: 0 }), 'sold_out'],
    ['started event with seats', makeEvent({ startsAt: '2030-01-01T11:59:59.999Z' }), 'started'],
    ['event starting exactly now', makeEvent({ startsAt: now.toISOString() }), 'started'],
    ['started and sold-out event', makeEvent({ startsAt: now.toISOString(), seatsAvailable: 0 }), 'started'],
  ] as const)('returns %s status for %s', (_description, event, expected) => {
    expect(eventStatus(event, now)).toBe(expected);
  });
});
