import type { Event } from '../types/api';

export type EventStatus = 'started' | 'sold_out' | 'available';

/** Returns the event state, giving a started event precedence over its seat count. */
export function eventStatus(event: Event, now: Date): EventStatus {
  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    return 'started';
  }
  if (event.seatsAvailable === 0) {
    return 'sold_out';
  }
  return 'available';
}
