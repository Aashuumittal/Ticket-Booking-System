import { Clock, SystemClock } from '../../shared/clock';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors';
import { EventRepository } from '../events/events.repository';
import { BookingRecord, BookingRepository } from './bookings.repository';

/** Booking rules. Knows nothing about HTTP or SQL. */
export class BookingsService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly clock: Clock = new SystemClock()
  ) {}

  /**
   * Books tickets for an event.
   *
   * The repository reserves the seats atomically and returns null if it could
   * not. Only then is the event read, to say why: that keeps the success path
   * to a single statement, which is what makes concurrent bookings safe.
   */
  async book(eventId: string, userId: string, tickets: number): Promise<BookingRecord> {
    const booking = await this.bookings.book({
      eventId,
      userId,
      tickets,
      now: this.clock.now(),
    });
    if (booking) {
      return booking;
    }

    const event = await this.events.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (this.hasStarted(event.startsAt)) {
      throw new ConflictError('This event has already started');
    }
    throw new ConflictError(
      event.seatsAvailable === 0
        ? 'This event is sold out'
        : `Only ${event.seatsAvailable} seats are left for this event`
    );
  }

  /** The signed-in user's own bookings, newest first. */
  async listForUser(userId: string, limit: number, offset: number): Promise<BookingRecord[]> {
    return this.bookings.findByUser(userId, limit, offset);
  }

  /**
   * Cancels one of the user's own bookings and returns its seats.
   *
   * As with booking, the conditions are enforced in the UPDATE itself, so two
   * cancellations cannot both succeed. The booking is read afterwards only to
   * report the right error.
   */
  async cancel(bookingId: string, userId: string): Promise<BookingRecord> {
    const cancelled = await this.bookings.cancel({
      bookingId,
      userId,
      now: this.clock.now(),
    });
    if (cancelled) {
      return cancelled;
    }

    const state = await this.bookings.findState(bookingId);
    if (!state) {
      throw new NotFoundError('Booking not found');
    }
    if (state.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }
    if (state.status === 'cancelled') {
      throw new ConflictError('This booking has already been cancelled');
    }
    throw new ConflictError('This event has already started, so the booking cannot be cancelled');
  }

  private hasStarted(startsAt: string): boolean {
    return new Date(startsAt).getTime() <= this.clock.now().getTime();
  }
}
