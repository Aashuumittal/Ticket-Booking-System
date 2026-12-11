import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { validateQuery } from '../../middleware/validateQuery';
import { pathParam, validateUuidParam } from '../../middleware/validateUuidParam';
import { listEventsQuerySchema, ListEventsQuery } from '../events/events.schemas';
import { BookingsService } from './bookings.service';
import { BookTicketsInput, bookTicketsSchema } from './bookings.schemas';
import { toBookingResponse } from './bookings.presenter';
import { UnauthorizedError } from '../../shared/errors';

/** The signed-in user's id, which authenticate has already put on the request. */
function currentUserId(req: Request): string {
  const id = req.user?.sub;
  if (!id) {
    throw new UnauthorizedError();
  }
  return id;
}

/**
 * Booking an event lives under the event's own path, so it is mounted on
 * /api/events alongside the events router.
 */
export function createEventBookingRouter(bookings: BookingsService): Router {
  const router = Router();

  router.post(
    '/:id/book',
    authenticate,
    validateUuidParam('id'),
    validateBody(bookTicketsSchema),
    async (req: Request, res: Response) => {
      const { tickets } = req.body as BookTicketsInput;
      const booking = await bookings.book(pathParam(req, 'id'), currentUserId(req), tickets);
      res.status(201).json({ booking: toBookingResponse(booking) });
    }
  );

  return router;
}

/** Mounted at /api/bookings. */
export function createBookingsRouter(bookings: BookingsService): Router {
  const router = Router();

  router.get(
    '/me',
    authenticate,
    validateQuery(listEventsQuerySchema),
    async (req: Request, res: Response) => {
      const { limit, offset } = req.validatedQuery as ListEventsQuery;
      const mine = await bookings.listForUser(currentUserId(req), limit, offset);
      res.status(200).json({ bookings: mine.map(toBookingResponse) });
    }
  );

  router.post(
    '/:id/cancel',
    authenticate,
    validateUuidParam('id'),
    async (req: Request, res: Response) => {
      const booking = await bookings.cancel(pathParam(req, 'id'), currentUserId(req));
      res.status(200).json({ booking: toBookingResponse(booking) });
    }
  );

  return router;
}
