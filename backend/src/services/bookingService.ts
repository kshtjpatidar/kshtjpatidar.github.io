import { AppError } from '../domain/appError.js';
import type { BookingRecord, BookingWithEvent } from '../domain/booking.js';
import { assertEventBookable, BookingPolicy, validateTicketCount } from '../domain/bookingPolicy.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import { fromMinor } from '../domain/money.js';
import type { BookingRepository } from '../repositories/bookingRepository.js';
import type { EventRepository } from '../repositories/eventRepository.js';
import type { Clock } from '../utils/clock.js';

export interface BookingResponse extends Omit<BookingRecord, 'totalPriceMinor'> {
  totalPrice: number;
}

export interface BookingWithEventResponse extends BookingResponse {
  canCancel: boolean;
  event: BookingWithEvent['event'];
}

function toBookingResponse(booking: BookingRecord): BookingResponse {
  const { totalPriceMinor, ...record } = booking;
  return { ...record, totalPrice: fromMinor(totalPriceMinor) };
}

/** Applies booking policy before delegating the atomic reservation to storage. */
export class BookingService {
  constructor(
    private readonly events: EventRepository,
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  /** Creates a booking after checking event status, ticket count, and seat availability. */
  book(userId: number, eventId: number, tickets: number): BookingResponse {
    const event = this.events.findById(eventId);
    if (!event) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }

    const now = this.clock.now();
    assertEventBookable(event, now);
    validateTicketCount(tickets, event.seatsAvailable);

    return toBookingResponse(
      this.bookings.book(userId, eventId, tickets, now.toISOString()),
    );
  }

  /** Cancels an owned booking while cancellation remains open. */
  cancel(userId: number, bookingId: number): BookingResponse {
    const booking = this.bookings.findById(bookingId);
    if (!booking) {
      throw new AppError(404, ERROR_CODES.BOOKING_NOT_FOUND, 'Booking was not found.');
    }
    if (booking.userId !== userId) {
      throw new AppError(403, ERROR_CODES.FORBIDDEN, 'You cannot cancel this booking.');
    }
    if (booking.status === 'cancelled') {
      throw new AppError(
        409,
        ERROR_CODES.BOOKING_ALREADY_CANCELLED,
        'Booking has already been cancelled.',
      );
    }

    const now = this.clock.now();
    if (!BookingPolicy.canCancel(booking, booking.event, now)) {
      throw new AppError(409, ERROR_CODES.CANCELLATION_CLOSED, 'The cancellation period has ended.');
    }

    return toBookingResponse(this.bookings.cancel(bookingId, now.toISOString()));
  }

  /** Lists a user's bookings with event details and current cancellation eligibility. */
  listForUser(userId: number): BookingWithEventResponse[] {
    const now = this.clock.now();
    return this.bookings.listForUser(userId).map((booking) => ({
      ...toBookingResponse(booking),
      canCancel: BookingPolicy.canCancel(booking, booking.event, now),
      event: booking.event,
    }));
  }
}
