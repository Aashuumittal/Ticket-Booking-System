import { EventsService } from '../../src/modules/events/events.service';
import { EventRecord, EventRepository } from '../../src/modules/events/events.repository';
import { CreateEventInput, UpdateEventInput } from '../../src/modules/events/events.schemas';
import { FixedClock } from '../../src/shared/clock';

const NOW = new Date('2026-06-01T12:00:00.000Z');
const clock = new FixedClock(NOW);

/** A stub repository, so the service is tested on its own rules. */
function fakeRepository(overrides: Partial<EventRepository> = {}): EventRepository {
  return {
    create: vi.fn(async (input: CreateEventInput) => eventRecord({ ...input, id: 'created' })),
    findById: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
    update: vi.fn(async () => null),
    addSeats: vi.fn(async () => null),
    deleteById: vi.fn(async () => false),
    ...overrides,
  };
}

function eventRecord(overrides: Partial<EventRecord> = {}): EventRecord {
  return {
    id: 'event-1',
    eventCode: 'EVT-1',
    name: 'Summer Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: '2026-07-01T18:00:00.000Z',
    ticketPriceCents: 150000,
    seatsTotal: 100,
    seatsAvailable: 100,
    ...overrides,
  };
}

function createInput(overrides: Partial<CreateEventInput> = {}): CreateEventInput {
  return {
    eventCode: 'EVT-1',
    name: 'Summer Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: '2026-07-01T18:00:00.000Z',
    ticketPriceCents: 150000,
    seats: 100,
    ...overrides,
  };
}

function updateInput(overrides: Partial<UpdateEventInput> = {}): UpdateEventInput {
  const { seats: _seats, ...details } = createInput();
  return { ...details, ...overrides };
}

describe('EventsService', () => {
  describe('create', () => {
    it('creates an event that starts in the future', async () => {
      const repository = fakeRepository();
      const service = new EventsService(repository, clock);

      await service.create(createInput({ startsAt: '2026-07-01T18:00:00.000Z' }));

      expect(repository.create).toHaveBeenCalled();
    });

    it('refuses an event whose start time has passed', async () => {
      const repository = fakeRepository();
      const service = new EventsService(repository, clock);

      await expect(
        service.create(createInput({ startsAt: '2026-05-31T18:00:00.000Z' }))
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(repository.create).not.toHaveBeenCalled();
    });

    it('treats a start time of exactly now as already started', async () => {
      const repository = fakeRepository();
      const service = new EventsService(repository, clock);

      await expect(
        service.create(createInput({ startsAt: NOW.toISOString() }))
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe('update', () => {
    it('reports 404 when the event does not exist', async () => {
      const service = new EventsService(fakeRepository(), clock);

      await expect(service.update('missing', updateInput())).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it('refuses to move a start time into the past', async () => {
      const existing = eventRecord();
      const repository = fakeRepository({ findById: vi.fn(async () => existing) });
      const service = new EventsService(repository, clock);

      await expect(
        service.update(existing.id, updateInput({ startsAt: '2026-01-01T00:00:00.000Z' }))
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('lets an event that already started keep its start time', async () => {
      const started = eventRecord({ startsAt: '2026-01-01T00:00:00.000Z' });
      const repository = fakeRepository({
        findById: vi.fn(async () => started),
        update: vi.fn(async () => ({ ...started, name: 'Corrected' })),
      });
      const service = new EventsService(repository, clock);

      const updated = await service.update(
        started.id,
        updateInput({ startsAt: started.startsAt, name: 'Corrected' })
      );

      expect(updated.name).toBe('Corrected');
    });

    it('reports 404 when the event is deleted between the read and the write', async () => {
      const repository = fakeRepository({
        findById: vi.fn(async () => eventRecord()),
        update: vi.fn(async () => null),
      });
      const service = new EventsService(repository, clock);

      await expect(service.update('event-1', updateInput())).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe('addSeats', () => {
    it('returns the updated event when the addition succeeds', async () => {
      const repository = fakeRepository({
        addSeats: vi.fn(async () => eventRecord({ seatsTotal: 150, seatsAvailable: 150 })),
      });
      const service = new EventsService(repository, clock);

      const updated = await service.addSeats('event-1', 50);

      expect(updated.seatsTotal).toBe(150);
    });

    it('reports 404 when nothing was updated and the event is gone', async () => {
      const service = new EventsService(fakeRepository(), clock);

      await expect(service.addSeats('missing', 50)).rejects.toMatchObject({ statusCode: 404 });
    });

    it('reports 409 when nothing was updated but the event exists, meaning the cap was hit', async () => {
      const repository = fakeRepository({ findById: vi.fn(async () => eventRecord()) });
      const service = new EventsService(repository, clock);

      await expect(service.addSeats('event-1', 999_999)).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });

  describe('delete', () => {
    it('reports 404 when no row was removed', async () => {
      const service = new EventsService(fakeRepository(), clock);

      await expect(service.delete('missing')).rejects.toMatchObject({ statusCode: 404 });
    });

    it('resolves when a row was removed', async () => {
      const repository = fakeRepository({ deleteById: vi.fn(async () => true) });
      const service = new EventsService(repository, clock);

      await expect(service.delete('event-1')).resolves.toBeUndefined();
    });
  });

  it('hides past events when listing', async () => {
    const repository = fakeRepository();
    const service = new EventsService(repository, clock);

    await service.list({ limit: 50, offset: 0 });

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ includePast: false }),
      NOW
    );
  });
});
