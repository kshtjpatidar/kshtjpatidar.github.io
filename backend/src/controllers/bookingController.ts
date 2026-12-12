import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../domain/appError.js';
import { createBookingSchema } from '../domain/bookingSchemas.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import { BookingService } from '../services/bookingService.js';
import { validationError } from './validationError.js';

const eventIdSchema = z.coerce.number().int().positive().refine(Number.isSafeInteger);

export interface BookingController {
  book: RequestHandler;
  cancel: RequestHandler;
  listForUser: RequestHandler;
}


/** Maps a booking request to the booking service and HTTP response. */
export function createBookingController(bookingService: BookingService): BookingController {
  return {
    book: (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        throw validationError(parsedId.error.issues);
      }
      const parsedBody = createBookingSchema.safeParse(request.body);
      if (!parsedBody.success) {
        throw validationError(parsedBody.error.issues);
      }
      if (!request.user) {
        throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication is required.');
      }

      response.status(201).json({
        booking: bookingService.book(request.user.id, parsedId.data, parsedBody.data.tickets),
      });
    },
    cancel: (request, response) => {
      const parsedId = eventIdSchema.safeParse(request.params.id);
      if (!parsedId.success) {
        throw validationError(parsedId.error.issues);
      }
      if (!request.user) {
        throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication is required.');
      }

      response.json({ booking: bookingService.cancel(request.user.id, parsedId.data) });
    },
    listForUser: (request, response) => {
      if (!request.user) {
        throw new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication is required.');
      }

      response.json({ bookings: bookingService.listForUser(request.user.id) });
    },
  };
}
