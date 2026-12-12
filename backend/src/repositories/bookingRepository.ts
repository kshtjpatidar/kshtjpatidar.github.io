import type { BookingRecord, BookingWithEvent } from '../domain/booking.js';

export interface BookingRepository {
  /** Atomically reserves seats and snapshots the event price for the booking. */
  book(userId: number, eventId: number, tickets: number, bookedAt: string): BookingRecord;
  /** Finds a booking and its event details for owner and policy checks. */
  findById(id: number): BookingWithEvent | undefined;
  /** Lists all bookings belonging to a user, newest first. */
  listForUser(userId: number): BookingWithEvent[];
  /** Atomically cancels a confirmed booking and returns its seats. */
  cancel(id: number, cancelledAt: string): BookingRecord;
}
