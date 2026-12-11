import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody } from '../../middleware/validate';
import { pathParam, validateUuidParam } from '../../middleware/validateUuidParam';
import { EventsService } from './events.service';
import {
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

  return router;
}
