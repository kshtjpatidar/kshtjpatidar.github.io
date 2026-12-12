import { describe, expect, it } from 'vitest';
import { assertEventBookable, validateTicketCount } from '../../src/domain/bookingPolicy.js';

const now = new Date('2026-12-14T10:00:00.000Z');

describe('validateTicketCount', () => {
  it('accepts an integer ticket count within the available seats', () => {
    expect(() => validateTicketCount(2, 5)).not.toThrow();
  });

  it.each([0, -1, 1.5, 1e21])('rejects invalid ticket count %s', (tickets) => {
    expect(() => validateTicketCount(tickets, 5)).toThrow();
  });

  it('rejects ticket counts greater than available seats', () => {
    expect(() => validateTicketCount(6, 5)).toThrow();
  });
});

describe('assertEventBookable', () => {
  it('accepts an event that starts after now', () => {
    expect(() => assertEventBookable(
      { startsAt: '2026-12-15T10:00:00.000Z' },
      now,
    )).not.toThrow();
  });

  it.each(['2026-12-14T10:00:00.000Z', '2026-12-14T09:59:59.999Z'])(
    'rejects an event starting at or before now: %s',
    (startsAt) => {
      expect(() => assertEventBookable({ startsAt }, now)).toThrow();
    },
  );
});
