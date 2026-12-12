import type { RequestHandler } from 'express';
import { AppError } from '../domain/appError.js';
import { ERROR_CODES } from '../domain/errorCodes.js';
import type { AuthenticatedUser } from '../services/authService.js';
import { AuthService } from '../services/authService.js';
import type { Clock } from '../utils/clock.js';

export interface AuthenticationDependencies {
  jwtSecret: string;
  clock: Clock;
}

declare global {
  // Express request types are extended through namespace merging.
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/** Verifies the bearer token and attaches its user identity to the request. */
export function authenticate(dependencies: AuthenticationDependencies): RequestHandler {
  return (request, _response, next) => {
    const authorization = request.get('authorization');
    const match = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      next(new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'A valid bearer token is required.'));
      return;
    }

    try {
      request.user = AuthService.verifyToken(match[1], dependencies.jwtSecret, dependencies.clock);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Restricts a route to authenticated admin users. */
export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!request.user) {
    next(new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication is required.'));
    return;
  }
  if (request.user.role !== 'admin') {
    next(new AppError(403, ERROR_CODES.FORBIDDEN, 'Administrator access is required.'));
    return;
  }
  next();
};
