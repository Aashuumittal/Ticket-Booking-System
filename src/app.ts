import express, { Express } from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { createPool } from './db/pool';
import { getCorsOrigins } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { AuthService } from './modules/auth/auth.service';
import { TokenService } from './modules/auth/token.service';
import { EventsService } from './modules/events/events.service';
import { PgEventRepository } from './modules/events/events.repository';
import { createEventsRouter } from './modules/events/events.routes';
import { BookingsService } from './modules/bookings/bookings.service';
import { PgBookingRepository } from './modules/bookings/bookings.repository';
import {
  createBookingsRouter,
  createEventBookingRouter,
} from './modules/bookings/bookings.routes';
import { PgUserRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';

export interface AppOptions {
  /** Injected pool, so tests can point the app at a specific database. */
  pool?: Pool;
}

/**
 * Builds the Express application without starting a server.
 * Keeping creation separate from listening lets tests import the app directly.
 */
export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const pool = options.pool ?? createPool();

  // Browsers only need this when the frontend is served from another origin,
  // as it is in production. Unset in development, where the Vite proxy makes
  // the frontend same-origin. Auth is a Bearer token rather than a cookie, so
  // credentialed requests are deliberately not enabled.
  const allowedOrigins = getCorsOrigins();
  if (allowedOrigins.length > 0) {
    app.use(cors({ origin: allowedOrigins }));
  }

  app.use(express.json());

  // Liveness check: confirms the service is running.
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Feature modules. Each one receives its dependencies from here.
  app.use(
    '/api/auth',
    createAuthRouter(new AuthService(new PgUserRepository(pool), new TokenService()))
  );

  const eventRepository = new PgEventRepository(pool);
  const bookingsService = new BookingsService(new PgBookingRepository(pool), eventRepository);

  app.use('/api/events', createEventsRouter(new EventsService(eventRepository)));
  // Booking an event lives under the event's path, so a second router shares it.
  app.use('/api/events', createEventBookingRouter(bookingsService));
  app.use('/api/bookings', createBookingsRouter(bookingsService));

  // Must be registered after all routes so it catches their errors.
  app.use(errorHandler);

  return app;
}
