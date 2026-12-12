import { AppError } from './appError.js';
import type { BookingRecord } from './booking.js';
import type { EventRecord } from './event.js';
import { ERROR_CODES } from './errorCodes.js';

/** Rejects invalid ticket counts and requests that exceed currently available seats. */
export function validateTicketCount(tickets: number, seatsAvailable: number): void {
  if (!Number.isSafeInteger(tickets) || tickets < 1) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Tickets must be a positive safe integer.',
      [{ field: 'tickets', message: 'Must be a positive safe integer.' }],
    );
  }
  if (tickets > seatsAvailable) {
    throw new AppError(
      409,
      ERROR_CODES.INSUFFICIENT_SEATS,
      `Only ${seatsAvailable} seats remain.`,
    );
  }
}

/** Rejects events whose start time is at or before the supplied clock time. */
export function assertEventBookable(event: Pick<EventRecord, 'startsAt'>, now: Date): void {
  if (Date.parse(event.startsAt) <= now.getTime()) {
    throw new AppError(
      409,
      ERROR_CODES.EVENT_ALREADY_STARTED,
      'This event has already started.',
    );
  }
}

/** Reports whether a confirmed booking may still be cancelled. */
export function canCancel(
  booking: Pick<BookingRecord, 'status'>,
  event: Pick<EventRecord, 'startsAt'>,
  now: Date,
): boolean {
  return booking.status === 'confirmed' && Date.parse(event.startsAt) > now.getTime();
}

export const BookingPolicy = { canCancel };
