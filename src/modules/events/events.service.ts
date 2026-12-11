import { Clock, SystemClock } from '../../shared/clock';
import { NotFoundError, ValidationError } from '../../shared/errors';
import { CreateEventInput, UpdateEventInput } from './events.schemas';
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
   * Replaces an event's details.
   *
   * A start time may not be moved into the past, but an event that has already
   * started may keep its existing start time, so details such as a misspelled
   * name can still be corrected afterwards.
   */
  async update(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.events.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (!isSameInstant(input.startsAt, existing.startsAt)) {
      this.assertStartsInFuture(input.startsAt);
    }

    const updated = await this.events.update(id, input);
    if (!updated) {
      // The event was deleted between the read above and this write.
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  /**
   * An event that has already started cannot be created or rescheduled, since
   * it could never be booked. Exactly "now" counts as started.
   */
  private assertStartsInFuture(startsAt: string): void {
    if (new Date(startsAt).getTime() <= this.clock.now().getTime()) {
      throw new ValidationError('startsAt must be in the future');
    }
  }
}

function isSameInstant(a: string, b: string): boolean {
  return new Date(a).getTime() === new Date(b).getTime();
}
