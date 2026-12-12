import type { RequestHandler } from 'express';
import { z } from 'zod';


import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from '../domain/eventSchemas.js';
import { EventService } from '../services/eventService.js';
import { validationError } from './validationError.js';

const eventIdSchema = z.coerce.number().int().positive();

export interface EventController {
  list: RequestHandler;
  search: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
  addSeats: RequestHandler;
}


/** Maps event write requests to service calls and HTTP responses. */
export function createEventController(eventService: EventService): EventController {
  return {
    list: (_request, response) => {
      response.json({ events: eventService.listUpcoming() });
    },
    search: (request, response) => {
      const parsed = searchEventsSchema.safeParse(request.query);
      if (!parsed.success) {
        throw validationError(parsed.error.issues);
      }
      response.json({ events: eventService.search(parsed.data) });
    },
    create: (request, response) => {
      const parsed = createEventSchema.safeParse(request.body);
      if (!parsed.success) {
        throw validationError(parsed.error.issues);
      }
      response.status(201).json({ event: eventService.create(parsed.data) });
    },
    update: (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        throw validationError(parsedId.error.issues);
      }
      const parsedEvent = updateEventSchema.safeParse(request.body);
      if (!parsedEvent.success) {
        throw validationError(parsedEvent.error.issues);
      }
      response.json({ event: eventService.update(parsedId.data, parsedEvent.data) });
    },
    remove: (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        throw validationError(parsedId.error.issues);
      }
      eventService.delete(parsedId.data);
      response.status(204).end();
    },
    addSeats: (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        throw validationError(parsedId.error.issues);
      }
      const parsedBody = addSeatsSchema.safeParse(request.body);
      if (!parsedBody.success) {
        throw validationError(parsedBody.error.issues);
      }
      response.json({ event: eventService.addSeats(parsedId.data, parsedBody.data.seats) });
    },
  };
}
