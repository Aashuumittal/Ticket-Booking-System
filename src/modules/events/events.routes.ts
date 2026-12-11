import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody } from '../../middleware/validate';
import { pathParam, validateUuidParam } from '../../middleware/validateUuidParam';
import { EventsService } from './events.service';
import {
  AddSeatsInput,
  addSeatsSchema,
  CreateEventInput,
  createEventSchema,
  UpdateEventInput,
  updateEventSchema,
} from './events.schemas';
import { toEventResponse } from './events.presenter';

/** Builds the /api/events router. Managing events is admin-only. */
export function createEventsRouter(events: EventsService): Router {
  const router = Router();

  /** Every management route needs a signed-in admin. */
  const adminOnly = [authenticate, requireAdmin];

  router.post(
    '/',
    ...adminOnly,
    validateBody(createEventSchema),
    async (req: Request, res: Response) => {
      const event = await events.create(req.body as CreateEventInput);
      res.status(201).json({ event: toEventResponse(event) });
    }
  );

  router.put(
    '/:id',
    ...adminOnly,
    validateUuidParam('id'),
    validateBody(updateEventSchema),
    async (req: Request, res: Response) => {
      const event = await events.update(pathParam(req, 'id'), req.body as UpdateEventInput);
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
      const event = await events.addSeats(pathParam(req, 'id'), seats);
      res.status(200).json({ event: toEventResponse(event) });
    }
  );

  router.delete(
    '/:id',
    ...adminOnly,
    validateUuidParam('id'),
    async (req: Request, res: Response) => {
      await events.delete(pathParam(req, 'id'));
      res.status(204).send();
    }
  );

  return router;
}
