import type { EventRecord, EventSearchCriteria, NewEvent, UpdatedEvent } from '../domain/event.js';

export interface EventRepository {
  /** Inserts an event and maps a unique code violation to its domain conflict. */
  create(event: NewEvent): EventRecord;
  /** Retrieves one event by its database identifier. */
  findById(id: number): EventRecord | undefined;
  /** Updates editable event fields while preserving creation time and seats. */
  update(id: number, event: UpdatedEvent): EventRecord | undefined;
  /** Adds seats only while the event remains in the future. */
  addSeats(id: number, seats: number, now: string): EventRecord | undefined;
  /** Deletes an event by its database identifier. */
  delete(id: number): boolean;
  /** Checks whether any booking references the event. */
  hasBookings(eventId: number): boolean;
  /** Lists events starting strictly after the supplied UTC timestamp. */
  listUpcoming(now: string): EventRecord[];
  /** Searches upcoming events using bound filter values. */
  search(criteria: EventSearchCriteria): EventRecord[];
}
