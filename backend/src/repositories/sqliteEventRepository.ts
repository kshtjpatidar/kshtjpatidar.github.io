import Database from 'better-sqlite3';
import { AppError } from '../domain/appError.js';
import type { EventRecord, EventSearchCriteria, NewEvent, UpdatedEvent } from '../domain/event.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import type { EventRepository } from './eventRepository.js';

interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventRecord['category'];
  starts_at: string;
  price_minor: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

/** Implements event persistence with parameterized SQLite statements. */
export class SqliteEventRepository implements EventRepository {
  constructor(private readonly db: Database.Database) {}

  /** Inserts an event and maps duplicate codes to a domain conflict. */
  create(event: NewEvent): EventRecord {
    try {
      const result = this.db.prepare(
        `INSERT INTO events
          (code, name, venue, category, starts_at, price_minor, seats_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        event.code,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.priceMinor,
        event.seatsAvailable,
        event.createdAt,
        event.updatedAt,
      );
      return { id: Number(result.lastInsertRowid), ...event };
    } catch (error) {
      this.throwDuplicateCode(error, event.code);
    }
  }

  /** Retrieves one event by its database identifier. */
  findById(id: number): EventRecord | undefined {
    const row = this.db.prepare(
      `SELECT id, code, name, venue, category, starts_at, price_minor,
              seats_available, created_at, updated_at
       FROM events WHERE id = ?`,
    ).get(id) as EventRow | undefined;
    return row ? this.toRecord(row) : undefined;
  }

  /** Updates editable event fields while preserving creation time and seats. */
  update(id: number, event: UpdatedEvent): EventRecord | undefined {
    try {
      const result = this.db.prepare(
        `UPDATE events
         SET code = ?, name = ?, venue = ?, category = ?, starts_at = ?,
             price_minor = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        event.code,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.priceMinor,
        event.updatedAt,
        id,
      );
      return result.changes === 0 ? undefined : this.findById(id);
    } catch (error) {
      this.throwDuplicateCode(error, event.code);
    }
  }

  /** Adds seats with a start-time guard to prevent updates after an event begins. */
  addSeats(id: number, seats: number, now: string): EventRecord | undefined {
    const result = this.db.prepare(
      'UPDATE events SET seats_available = seats_available + ? WHERE id = ? AND starts_at > ?',
    ).run(seats, id, now);
    return result.changes === 0 ? undefined : this.findById(id);
  }

  /** Deletes an event and reports whether a row was removed. */
  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }

  /** Checks whether any booking references the event. */
  hasBookings(eventId: number): boolean {
    return this.db.prepare('SELECT 1 FROM bookings WHERE event_id = ? LIMIT 1').get(eventId) !== undefined;
  }

  /** Lists events starting strictly after the supplied UTC timestamp. */
  listUpcoming(now: string): EventRecord[] {
    return this.findMany('starts_at > ?', [now]);
  }

  /** Searches upcoming events with parameterized filters and literal LIKE matching. */
  search(criteria: EventSearchCriteria): EventRecord[] {
    const conditions = ['starts_at > ?'];
    const parameters: Array<string | number> = [criteria.now];

    if (criteria.q) {
      conditions.push("name LIKE ? ESCAPE '\\'");
      parameters.push(`%${this.escapeLike(criteria.q)}%`);
    }
    if (criteria.venue) {
      conditions.push("venue LIKE ? ESCAPE '\\'");
      parameters.push(`%${this.escapeLike(criteria.venue)}%`);
    }
    if (criteria.category) {
      conditions.push('category = ?');
      parameters.push(criteria.category);
    }
    if (criteria.dateFrom) {
      conditions.push('starts_at >= ?');
      parameters.push(criteria.dateFrom);
    }
    if (criteria.dateTo) {
      conditions.push('starts_at <= ?');
      parameters.push(criteria.dateTo);
    }
    if (criteria.minPriceMinor !== undefined) {
      conditions.push('price_minor >= ?');
      parameters.push(criteria.minPriceMinor);
    }
    if (criteria.maxPriceMinor !== undefined) {
      conditions.push('price_minor <= ?');
      parameters.push(criteria.maxPriceMinor);
    }

    return this.findMany(conditions.join(' AND '), parameters);
  }

  private findMany(where: string, parameters: Array<string | number>): EventRecord[] {
    const rows = this.db.prepare(
      `SELECT id, code, name, venue, category, starts_at, price_minor,
              seats_available, created_at, updated_at
       FROM events WHERE ${where} ORDER BY starts_at ASC, id ASC`,
    ).all(...parameters) as EventRow[];
    return rows.map((row) => this.toRecord(row));
  }

  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&');
  }

  private toRecord(row: EventRow): EventRecord {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      venue: row.venue,
      category: row.category,
      startsAt: row.starts_at,
      priceMinor: row.price_minor,
      seatsAvailable: row.seats_available,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private throwDuplicateCode(error: unknown, code: string): never {
    if (error instanceof Error && 'code' in error && error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new AppError(
        409,
        ERROR_CODES.DUPLICATE_EVENT_CODE,
        `Event code ${code} already exists.`,
      );
    }
    throw error;
  }
}
