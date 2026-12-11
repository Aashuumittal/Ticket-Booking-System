import { Clock, SystemClock } from '../../shared/clock';
import { ValidationError } from '../../shared/errors';
import { CreateEventInput } from './events.schemas';
import { EventRecord, EventRepository } from './events.repository';

/** Event rules. Knows nothing about HTTP or SQL. */
export class EventsService {
  constructor(
    private readonly events: EventRepository,
    private readonly clock: Clock = new SystemClock()
  ) {}

  /** Creates an event that starts in the future. Shape validation happens in the route. */
  async create(input: CreateEventInput): Promise<EventRecord> {
    this.assertStartsInFuture(input.startsAt);
    return this.events.create(input);
  }

  /**
   * An event that has already started cannot be created, since it could never
   * be booked. Exactly "now" counts as started.
   */
  private assertStartsInFuture(startsAt: string): void {
    if (new Date(startsAt).getTime() <= this.clock.now().getTime()) {
      throw new ValidationError('startsAt must be in the future');
    }
  }
}
