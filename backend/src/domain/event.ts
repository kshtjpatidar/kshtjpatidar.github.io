import type { EventCategory } from './eventSchemas.js';

export interface EventRecord {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  priceMinor: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewEvent {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  priceMinor: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export type UpdatedEvent = Omit<NewEvent, 'seatsAvailable' | 'createdAt'>;

export interface EventSearchCriteria {
  now: string;
  q?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: string;
  dateTo?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
}
