import { Router } from 'express';
import type { EventController } from '../controllers/eventController.js';
import { authenticate, requireAdmin, type AuthenticationDependencies } from '../middleware/auth.js';

/** Creates admin-only event write routes. */
export function createEventRouter(
  controller: EventController,
  authentication: AuthenticationDependencies,
): Router {
  const router = Router();
  const auth = authenticate(authentication);

  router.get('/search', auth, controller.search);
  router.get('/', auth, controller.list);
  router.post('/', auth, requireAdmin, controller.create);
  router.put('/:id', auth, requireAdmin, controller.update);
  router.delete('/:id', auth, requireAdmin, controller.remove);
  router.post('/:id/add-seats', auth, requireAdmin, controller.addSeats);
  return router;
}
