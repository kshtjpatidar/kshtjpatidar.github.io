import { z } from 'zod';
import { toMinor } from './money.js';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
export type EventCategory = typeof EVENT_CATEGORIES[number];

const codeSchema = z.string().trim().min(1).transform((code) => code.toUpperCase());
const eventNameSchema = z.string().trim().min(1);
const startsAtSchema = z.string()
  .datetime({ offset: true })
  .transform((startsAt) => new Date(startsAt).toISOString());
const priceSchema = z.number()
  .finite()
  .nonnegative()
  .refine((price) => {
    try {
      toMinor(price);
      return true;
    } catch {
      return false;
    }
  }, 'Price must have no more than two decimal places.');

const eventFieldsSchema = z.object({
  code: codeSchema,
  name: eventNameSchema,
  venue: eventNameSchema,
  category: z.enum(EVENT_CATEGORIES),
  startsAt: startsAtSchema,
  price: priceSchema,
});

export const createEventSchema = eventFieldsSchema.extend({
  seatsAvailable: z.number().int().min(0),
}).strict();

export const updateEventSchema = eventFieldsSchema.strict();

export const addSeatsSchema = z.object({
  seats: z.number().int().positive().refine(Number.isSafeInteger),
}).strict();

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;
const dateFilterSchema = z.string()
  .refine((value) => {
    if (dateOnlyPattern.test(value)) {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }
    return z.string().datetime({ offset: true }).safeParse(value).success;
  }, 'Expected an ISO-8601 date or datetime.');

function normalizeDateBound(value: string, endOfDay: boolean): string {
  if (dateOnlyPattern.test(value)) {
    return `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`;
  }
  return new Date(value).toISOString();
}

const searchPriceSchema = z.coerce.number().pipe(priceSchema);

export const searchEventsSchema = z.object({
  q: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.enum(EVENT_CATEGORIES).optional(),
  dateFrom: dateFilterSchema.transform((value) => normalizeDateBound(value, false)).optional(),
  dateTo: dateFilterSchema.transform((value) => normalizeDateBound(value, true)).optional(),
  minPrice: searchPriceSchema.optional(),
  maxPrice: searchPriceSchema.optional(),
}).strict().superRefine((filters, context) => {
  if (filters.dateFrom && filters.dateTo && Date.parse(filters.dateFrom) > Date.parse(filters.dateTo)) {
    context.addIssue({ code: 'custom', path: ['dateFrom'], message: 'dateFrom must be on or before dateTo.' });
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    context.addIssue({ code: 'custom', path: ['minPrice'], message: 'minPrice must be less than or equal to maxPrice.' });
  }
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
