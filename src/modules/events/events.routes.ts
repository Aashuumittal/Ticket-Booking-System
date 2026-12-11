import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { requireAdmin } from '../../middleware/requireAdmin';
import { validateBody } from '../../middleware/validate';
import { EventsService } from './events.service';
import { CreateEventInput, createEventSchema } from './events.schemas';
import { toEventResponse } from './events.presenter';

/** Builds the /api/events router. Creating events is admin-only. */
export function createEventsRouter(events: EventsService): Router {
  const router = Router();

  router.post(
    '/',
    authenticate,
    requireAdmin,
    validateBody(createEventSchema),
    async (req: Request, res: Response) => {
      const event = await events.create(req.body as CreateEventInput);
      res.status(201).json({ event: toEventResponse(event) });
    }
  );

  return router;
}
