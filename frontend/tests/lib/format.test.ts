import { describe, expect, it } from 'vitest';
import { formatDateTime, formatPrice } from '../../src/lib/format';

describe('formatPrice', () => {
  it('formats INR using the en-IN currency formatter', () => {
    const amount = 1234.5;
    const expected = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);

    expect(formatPrice(amount)).toBe(expected);
  });
});

describe('formatDateTime', () => {
  it("formats a date and time in the user's local timezone", () => {
    const value = '2030-06-07T14:30:00.000Z';
    const expected = new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(new Date(value));

    expect(formatDateTime(value)).toBe(expected);
  });
});
