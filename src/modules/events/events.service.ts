import { CreateEventInput } from './events.schemas';
import { EventRecord, EventRepository } from './events.repository';

/** Event rules. Knows nothing about HTTP or SQL. */
export class EventsService {
  constructor(private readonly events: EventRepository) {}

  /** Creates an event. Validation happens in the route before this is called. */
  create(input: CreateEventInput): Promise<EventRecord> {
    return this.events.create(input);
  }
}
