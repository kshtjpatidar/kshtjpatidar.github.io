import Database from 'better-sqlite3';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { EnvironmentConfig } from './config/env.js';
import { AppError } from './domain/appError.js';
import { ERROR_CODES } from './domain/errorCodes.js';
import { createAuthController } from './controllers/authController.js';
import { createBookingController } from './controllers/bookingController.js';
import { createEventController } from './controllers/eventController.js';
import { errorHandler } from './middleware/errorHandler.js';
import { SqliteBookingRepository } from './repositories/sqliteBookingRepository.js';
import { SqliteEventRepository } from './repositories/sqliteEventRepository.js';
import { UserRepository } from './repositories/userRepository.js';
import { createAuthRouter } from './routes/auth.js';
import { createBookingRouter, createUserBookingsRouter } from './routes/bookings.js';
import { createEventRouter } from './routes/events.js';
import { healthRouter } from './routes/health.js';
import { AuthService } from './services/authService.js';
import { BookingService } from './services/bookingService.js';
import { EventService } from './services/eventService.js';
import type { Clock } from './utils/clock.js';

export interface AppDependencies {
  db: Database.Database;
  clock: Clock;
  config: EnvironmentConfig;
}

/** Creates the Express application without opening a network listener. */
export function createApp(dependencies: AppDependencies): Express {
  const app = express();
  const authService = new AuthService(
    new UserRepository(dependencies.db),
    dependencies.clock,
    dependencies.config,
  );
  const authController = createAuthController(authService);
  const eventRepository = new SqliteEventRepository(dependencies.db);
  const authentication = {
    jwtSecret: dependencies.config.jwtSecret,
    clock: dependencies.clock,
  };
  const eventController = createEventController(
    new EventService(eventRepository, dependencies.clock),
  );
  const bookingController = createBookingController(
    new BookingService(
      eventRepository,
      new SqliteBookingRepository(dependencies.db),
      dependencies.clock,
    ),
  );

  app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => {
      callback(null, origin === dependencies.config.corsOrigin);
    },
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', healthRouter);
  app.use('/api/auth', createAuthRouter(authController));
  app.use('/api/events', createEventRouter(eventController, authentication));
  app.use('/api/events', createBookingRouter(bookingController, authentication));
  app.use('/api/bookings', createUserBookingsRouter(bookingController, authentication));
  app.use((_request, _response, next) => {
    next(new AppError(404, ERROR_CODES.NOT_FOUND, 'Route was not found.'));
  });
  app.use(errorHandler);
  return app;
}
