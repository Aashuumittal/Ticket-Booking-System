import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody } from '../../middleware/validate';
import { validateQuery } from '../../middleware/validateQuery';
import { pathParam, validateUuidParam } from '../../middleware/validateUuidParam';
import { EventsService } from './events.service';
import {
  AddSeatsInput,
  addSeatsSchema,
  listEventsQuerySchema,
  ListEventsQuery,
  searchEventsQuerySchema,
  SearchEventsQuery,
  CreateEventInput,
  createEventSchema,
  UpdateEventInput,
  updateEventSchema,
} from './events.schemas';
import { toEventResponse } from './events.presenter';

/** Builds the /api/events router. Managing events is admin-only. */
export function createEventsRouter(eventsService: EventsService): Router {
  const router = Router();

  /** Every management route needs a signed-in admin. */
  const adminOnly = [authenticate, requireAdmin];

  // Registered before any parameterised route, so "search" is never read as an id.
  router.get(
    '/search',
    authenticate,
    validateQuery(searchEventsQuerySchema),
    async (req: Request, res: Response) => {
      const events = await eventsService.search(req.validatedQuery as SearchEventsQuery);
      res.status(200).json({ events: events.map(toEventResponse) });
    }
  );

  router.get(
    '/',
    authenticate,
    validateQuery(listEventsQuerySchema),
    async (req: Request, res: Response) => {
      const events = await eventsService.list(req.validatedQuery as ListEventsQuery);
      res.status(200).json({ events: events.map(toEventResponse) });
    }
  );

  router.post(
    '/',
    ...adminOnly,
    validateBody(createEventSchema),
    async (req: Request, res: Response) => {
      const event = await eventsService.create(req.body as CreateEventInput);
      res.status(201).json({ event: toEventResponse(event) });
    }
  );

  router.put(
    '/:id',
    ...adminOnly,
    validateUuidParam('id'),
    validateBody(updateEventSchema),
    async (req: Request, res: Response) => {
      const event = await eventsService.update(pathParam(req, 'id'), req.body as UpdateEventInput);
      res.status(200).json({ event: toEventResponse(event) });
    }
  );

  router.post(
    '/:id/add-seats',
    ...adminOnly,
    validateUuidParam('id'),
    validateBody(addSeatsSchema),
    async (req: Request, res: Response) => {
      const { seats } = req.body as AddSeatsInput;
      const event = await eventsService.addSeats(pathParam(req, 'id'), seats);
      res.status(200).json({ event: toEventResponse(event) });
    }
  );

  router.delete(
    '/:id',
    ...adminOnly,
    validateUuidParam('id'),
    async (req: Request, res: Response) => {
      await eventsService.delete(pathParam(req, 'id'));
      res.status(204).send();
    }
  );

  return router;
}
