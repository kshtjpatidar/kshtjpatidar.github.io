import { Router } from 'express';
import type { BookingController } from '../controllers/bookingController.js';
import { authenticate, type AuthenticationDependencies } from '../middleware/auth.js';

/** Creates the authenticated route for booking an event. */
export function createBookingRouter(
  controller: BookingController,
  authentication: AuthenticationDependencies,
): Router {
  const router = Router();
  router.post('/:id/book', authenticate(authentication), controller.book);
  return router;
}

/** Creates authenticated routes for viewing and cancelling a user's bookings. */
export function createUserBookingsRouter(
  controller: BookingController,
  authentication: AuthenticationDependencies,
): Router {
  const router = Router();
  const auth = authenticate(authentication);
  router.get('/me', auth, controller.listForUser);
  router.post('/:id/cancel', auth, controller.cancel);
  return router;
}
