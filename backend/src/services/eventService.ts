import { AppError } from '../domain/appError.js';
import { assertEventBookable } from '../domain/bookingPolicy.js';
import type { EventRecord } from '../domain/event.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import { fromMinor, toMinor } from '../domain/money.js';
import type { CreateEventInput, SearchEventsInput, UpdateEventInput } from '../domain/eventSchemas.js';
import type { EventRepository } from '../repositories/eventRepository.js';
import type { Clock } from '../utils/clock.js';

export interface EventResponse {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventRecord['category'];
  startsAt: string;
  price: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

function toEventResponse(event: EventRecord): EventResponse {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt,
    price: fromMinor(event.priceMinor),
    seatsAvailable: event.seatsAvailable,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

/** Enforces event write rules and converts money at the service boundary. */
export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock,
  ) {}

  /** Lists future events in start-time order, including sold-out events. */
  listUpcoming(): EventResponse[] {
    return this.events.listUpcoming(this.clock.now().toISOString()).map(toEventResponse);
  }

  /** Searches future events using the requested AND-combined filters. */
  search(filters: SearchEventsInput): EventResponse[] {
    return this.events.search({
      now: this.clock.now().toISOString(),
      q: filters.q,
      venue: filters.venue,
      category: filters.category,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      minPriceMinor: filters.minPrice === undefined ? undefined : toMinor(filters.minPrice),
      maxPriceMinor: filters.maxPrice === undefined ? undefined : toMinor(filters.maxPrice),
    }).map(toEventResponse);
  }

  /** Creates a future event with a stable creation timestamp. */
  create(input: CreateEventInput): EventResponse {
    this.ensureFutureStart(input.startsAt);
    const now = this.clock.now().toISOString();
    return toEventResponse(this.events.create({
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      startsAt: input.startsAt,
      priceMinor: toMinor(input.price),
      seatsAvailable: input.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    }));
  }

  /** Updates event details without changing its seats or creation timestamp. */
  update(id: number, input: UpdateEventInput): EventResponse {
    this.ensureFutureStart(input.startsAt);
    const event = this.events.update(id, {
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      startsAt: input.startsAt,
      priceMinor: toMinor(input.price),
      updatedAt: this.clock.now().toISOString(),
    });

    if (!event) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }
    return toEventResponse(event);
  }

  /** Adds seats to an event that has not started. */
  addSeats(id: number, seats: number): EventResponse {
    const now = this.clock.now();
    const event = this.events.findById(id);
    if (!event) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }
    assertEventBookable(event, now);

    const updated = this.events.addSeats(id, seats, now.toISOString());
    if (updated) {
      return toEventResponse(updated);
    }

    const current = this.events.findById(id);
    if (!current) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }
    assertEventBookable(current, now);
    throw new AppError(
      500,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
      'Seats could not be added.',
    );
  }

  /** Deletes an event only when no booking references it. */
  delete(id: number): void {
    if (!this.events.findById(id)) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }
    if (this.events.hasBookings(id)) {
      throw new AppError(409, ERROR_CODES.EVENT_HAS_BOOKINGS, 'Event has bookings and cannot be deleted.');
    }
    if (!this.events.delete(id)) {
      throw new AppError(404, ERROR_CODES.EVENT_NOT_FOUND, 'Event was not found.');
    }
  }

  private ensureFutureStart(startsAt: string): void {
    if (Date.parse(startsAt) <= this.clock.now().getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Event start time must be in the future.',
        [{ field: 'startsAt', message: 'Must be after the current time.' }],
      );
    }
  }
}
