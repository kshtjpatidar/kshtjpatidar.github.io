import Database from 'better-sqlite3';
import { AppError } from '../domain/appError.js';
import type { BookingRecord, BookingWithEvent } from '../domain/booking.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import type { BookingRepository } from './bookingRepository.js';

interface EventPriceRow {
  price_minor: number;
}

interface AvailableSeatsRow {
  seats_available: number;
}

interface BookingRow extends BookingRecord {
  user_id: number;
  event_id: number;
  total_price_minor: number;
  booked_at: string;
  cancelled_at: string | null;
  related_event_id: number;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_starts_at: string;
}

interface StoredBookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price_minor: number;
  booked_at: string;
  status: BookingRecord['status'];
  cancelled_at: string | null;
}

const bookingEventSelect = `
  SELECT b.id, b.user_id, b.event_id, b.tickets, b.total_price_minor,
         b.booked_at, b.status, b.cancelled_at,
         e.id AS related_event_id, e.code AS event_code, e.name AS event_name,
         e.venue AS event_venue, e.starts_at AS event_starts_at
  FROM bookings b
  JOIN events e ON e.id = b.event_id`;

/** Persists bookings with transactional seat and cancellation updates. */
export class SqliteBookingRepository implements BookingRepository {
  constructor(private readonly db: Database.Database) {}

  /** Atomically reserves seats and snapshots the event price for the booking. */
  book(userId: number, eventId: number, tickets: number, bookedAt: string): BookingRecord {
    const transaction = this.db.transaction((): BookingRecord => {
      const event = this.db.prepare(
        'SELECT price_minor FROM events WHERE id = ?',
      ).get(eventId) as EventPriceRow | undefined;
      if (!event) {
        throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
      }

      const seatUpdate = this.db.prepare(
        `UPDATE events
         SET seats_available = seats_available - ?
         WHERE id = ? AND seats_available >= ?`,
      ).run(tickets, eventId, tickets);

      if (seatUpdate.changes !== 1) {
        const available = this.db.prepare(
          'SELECT seats_available FROM events WHERE id = ?',
        ).get(eventId) as AvailableSeatsRow | undefined;
        if (!available) {
          throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
        }
        throw new AppError(
          409,
          ERROR_CODES.INSUFFICIENT_SEATS,
          `Only ${available.seats_available} seats remain.`,
        );
      }

      const totalPriceMinor = event.price_minor * tickets;
      const result = this.db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price_minor, booked_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).run(userId, eventId, tickets, totalPriceMinor, bookedAt);

      return {
        id: Number(result.lastInsertRowid),
        userId,
        eventId,
        tickets,
        totalPriceMinor,
        bookedAt,
        status: 'confirmed',
        cancelledAt: null,
      };
    });

    return transaction.immediate();
  }

  /** Finds a booking and its event details for owner and policy checks. */
  findById(id: number): BookingWithEvent | undefined {
    const row = this.db.prepare(`${bookingEventSelect} WHERE b.id = ?`).get(id) as BookingRow | undefined;
    return row ? this.toBookingWithEvent(row) : undefined;
  }

  /** Lists all bookings belonging to a user, newest first. */
  listForUser(userId: number): BookingWithEvent[] {
    const rows = this.db.prepare(
      `${bookingEventSelect} WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`,
    ).all(userId) as BookingRow[];
    return rows.map((row) => this.toBookingWithEvent(row));
  }

  /** Atomically cancels a confirmed booking and returns its seats. */
  cancel(id: number, cancelledAt: string): BookingRecord {
    const transaction = this.db.transaction((): BookingRecord => {
      const booking = this.db.prepare(
        `SELECT id, user_id, event_id, tickets, total_price_minor, booked_at, status, cancelled_at
         FROM bookings WHERE id = ?`,
      ).get(id) as StoredBookingRow | undefined;
      if (!booking) {
        throw new AppError(404, ERROR_CODES.BOOKING_NOT_FOUND, 'Booking was not found.');
      }

      const statusUpdate = this.db.prepare(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = ?
         WHERE id = ? AND status = 'confirmed'`,
      ).run(cancelledAt, id);
      if (statusUpdate.changes !== 1) {
        throw new AppError(
          409,
          ERROR_CODES.BOOKING_ALREADY_CANCELLED,
          'Booking has already been cancelled.',
        );
      }

      const seatReturn = this.db.prepare(
        'UPDATE events SET seats_available = seats_available + ? WHERE id = ?',
      ).run(booking.tickets, booking.event_id);
      if (seatReturn.changes !== 1) {
        throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
      }

      return {
        id: booking.id,
        userId: booking.user_id,
        eventId: booking.event_id,
        tickets: booking.tickets,
        totalPriceMinor: booking.total_price_minor,
        bookedAt: booking.booked_at,
        status: 'cancelled',
        cancelledAt,
      };
    });

    return transaction.immediate();
  }

  private toBookingWithEvent(row: BookingRow): BookingWithEvent {
    return {
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPriceMinor: row.total_price_minor,
      bookedAt: row.booked_at,
      status: row.status,
      cancelledAt: row.cancelled_at,
      event: {
        id: row.related_event_id,
        code: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        startsAt: row.event_starts_at,
      },
    };
  }
}
