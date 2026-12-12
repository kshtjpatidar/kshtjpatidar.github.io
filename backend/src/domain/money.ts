/** Converts a non-negative decimal currency amount into integer minor units. */
export function toMinor(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new RangeError('Money must be a finite, non-negative amount.');
  }

  const scaled = amount * 100;
  const minor = Math.round(scaled);
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(scaled)) * 2;
  if (!Number.isSafeInteger(minor) || Math.abs(scaled - minor) > tolerance) {
    throw new RangeError('Money must have no more than two decimal places.');
  }
  return minor;
}

/** Converts non-negative integer minor units into decimal currency. */
export function fromMinor(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError('Minor units must be a non-negative safe integer.');
  }
  return amount / 100;
}
