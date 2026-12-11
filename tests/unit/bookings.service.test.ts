import { BookingsService } from '../../src/modules/bookings/bookings.service';
import {
  BookingRecord,
  BookingRepository,
  BookingState,
} from '../../src/modules/bookings/bookings.repository';
import { EventRecord, EventRepository } from '../../src/modules/events/events.repository';
import { FixedClock } from '../../src/shared/clock';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const clock = new FixedClock(NOW);
const FUTURE = '2026-07-01T18:00:00.000Z';
const PAST = '2026-01-01T18:00:00.000Z';

function fakeBookings(overrides: Partial<BookingRepository> = {}): BookingRepository {
  return {
    book: vi.fn(async () => null),
    cancel: vi.fn(async () => null),
    findByUser: vi.fn(async () => []),
    findState: vi.fn(async () => null),
    ...overrides,
  };
}

function fakeEvents(event: EventRecord | null = null): EventRepository {
  return {
    create: vi.fn(),
    findById: vi.fn(async () => event),
    findMany: vi.fn(async () => []),
    update: vi.fn(async () => null),
    addSeats: vi.fn(async () => null),
    deleteById: vi.fn(async () => false),
  } as unknown as EventRepository;
}

function eventRecord(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'EVT-1',
    name: 'Summer Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: FUTURE,
    ticketPriceCents: 150000,
    seatsTotal: 100,
    seatsAvailable: 100,
    ...overrides,
  };
}

function bookingRecord(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id: 'booking-1',
    userId: 'user-1',
    tickets: 2,
    unitPriceCents: 150000,
    totalCents: 300000,
    status: 'confirmed',
    bookedAt: NOW.toISOString(),
    cancelledAt: null,
    event: {
      id: 'event-1',
      eventCode: 'EVT-1',
      name: 'Summer Concert',
      venue: 'City Arena',
      category: 'concert',
      startsAt: FUTURE,
    },
    ...overrides,
  };
}

function bookingState(overrides: Partial<BookingState> = {}): BookingState {
  return { userId: 'user-1', status: 'confirmed', eventStartsAt: FUTURE, ...overrides };
}

describe('BookingsService', () => {
  describe('book', () => {
    it('returns the booking the repository reserved', async () => {
      const booking = bookingRecord();
      const service = new BookingsService(
        fakeBookings({ book: vi.fn(async () => booking) }),
        fakeEvents(),
        clock
      );

      await expect(service.book('event-1', 'user-1', 2)).resolves.toBe(booking);
    });

    it('passes its own clock to the repository, so the started check is consistent', async () => {
      const bookings = fakeBookings({ book: vi.fn(async () => bookingRecord()) });
      const service = new BookingsService(bookings, fakeEvents(), clock);

      await service.book('event-1', 'user-1', 2);

      expect(bookings.book).toHaveBeenCalledWith(
        expect.objectContaining({ eventId: 'event-1', userId: 'user-1', tickets: 2, now: NOW })
      );
    });

    // When the repository reserves nothing it returns null, and the service
    // reads the event to say why. These cover each reason.
    it('reports 404 when the event does not exist', async () => {
      const service = new BookingsService(fakeBookings(), fakeEvents(null), clock);

      await expect(service.book('missing', 'user-1', 1)).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('reports 409 when the event has already started', async () => {
      const service = new BookingsService(
        fakeBookings(),
        fakeEvents(eventRecord({ startsAt: PAST })),
        clock
      );

      await expect(service.book('event-1', 'user-1', 1)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/already started/i),
      });
    });

    it('reports a sold out event distinctly from one with too few seats', async () => {
      const soldOut = new BookingsService(
        fakeBookings(),
        fakeEvents(eventRecord({ seatsAvailable: 0 })),
        clock
      );
      const tooFew = new BookingsService(
        fakeBookings(),
        fakeEvents(eventRecord({ seatsAvailable: 3 })),
        clock
      );

      await expect(soldOut.book('event-1', 'user-1', 1)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/sold out/i),
      });
      await expect(tooFew.book('event-1', 'user-1', 5)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/only 3 seats/i),
      });
    });

    it('treats a start time of exactly now as already started', async () => {
      const service = new BookingsService(
        fakeBookings(),
        fakeEvents(eventRecord({ startsAt: NOW.toISOString() })),
        clock
      );

      await expect(service.book('event-1', 'user-1', 1)).rejects.toMatchObject({
        message: expect.stringMatching(/already started/i),
      });
    });
  });

  describe('cancel', () => {
    it('returns the cancelled booking', async () => {
      const cancelled = bookingRecord({ status: 'cancelled', cancelledAt: NOW.toISOString() });
      const service = new BookingsService(
        fakeBookings({ cancel: vi.fn(async () => cancelled) }),
        fakeEvents(),
        clock
      );

      await expect(service.cancel('booking-1', 'user-1')).resolves.toBe(cancelled);
    });

    it('reports 404 when the booking does not exist', async () => {
      const service = new BookingsService(fakeBookings(), fakeEvents(), clock);

      await expect(service.cancel('missing', 'user-1')).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('reports 403 when the booking belongs to someone else', async () => {
      const service = new BookingsService(
        fakeBookings({ findState: vi.fn(async () => bookingState({ userId: 'someone-else' })) }),
        fakeEvents(),
        clock
      );

      await expect(service.cancel('booking-1', 'user-1')).rejects.toMatchObject({
        statusCode: 403,
      });
    });

    it('checks ownership before revealing that a booking was already cancelled', async () => {
      const service = new BookingsService(
        fakeBookings({
          findState: vi.fn(async () =>
            bookingState({ userId: 'someone-else', status: 'cancelled' })
          ),
        }),
        fakeEvents(),
        clock
      );

      // A stranger learns only that it is not theirs, not what state it is in.
      await expect(service.cancel('booking-1', 'user-1')).rejects.toMatchObject({
        statusCode: 403,
      });
    });

    it('reports 409 when the booking was already cancelled', async () => {
      const service = new BookingsService(
        fakeBookings({ findState: vi.fn(async () => bookingState({ status: 'cancelled' })) }),
        fakeEvents(),
        clock
      );

      await expect(service.cancel('booking-1', 'user-1')).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/already been cancelled/i),
      });
    });

    it('reports 409 when the event has already started', async () => {
      const service = new BookingsService(
        fakeBookings({ findState: vi.fn(async () => bookingState({ eventStartsAt: PAST })) }),
        fakeEvents(),
        clock
      );

      await expect(service.cancel('booking-1', 'user-1')).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringMatching(/already started/i),
      });
    });
  });

  it('asks the repository for only the given user bookings', async () => {
    const bookings = fakeBookings();
    const service = new BookingsService(bookings, fakeEvents(), clock);

    await service.listForUser('user-1', 10, 20);

    expect(bookings.findByUser).toHaveBeenCalledWith('user-1', 10, 20);
  });
});
