import { describe, expect, it } from 'vitest';
import { fromMinor, toMinor } from '../../src/domain/money.js';

describe('money conversion', () => {
  it('converts decimal currency to integer minor units', () => {
    expect(toMinor(499.99)).toBe(49999);
  });

  it('avoids binary floating point drift', () => {
    expect(toMinor(0.1 + 0.2)).toBe(30);
  });

  it('rejects amounts with more than two decimal places', () => {
    expect(() => toMinor(1.234)).toThrow();
  });

  it('rejects negative amounts', () => {
    expect(() => toMinor(-0.01)).toThrow();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'rejects non-finite amount %s',
    (amount) => {
      expect(() => toMinor(amount)).toThrow();
    },
  );

  it('converts integer minor units back to decimal currency', () => {
    expect(fromMinor(49999)).toBe(499.99);
  });
});
