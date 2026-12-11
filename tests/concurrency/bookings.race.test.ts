import { PgBookingRepository } from '../../src/modules/bookings/bookings.repository';
import { createEvent } from '../helpers/events';
import { createAdminToken, createUser } from '../helpers/auth';
import { createApp } from '../../src/app';
import { readSeatBalance } from '../helpers/bookings';
import { getTestPool } from '../helpers/db';

/**
 * The tightest race test available: it calls the repository directly, so all
 * attempts start within microseconds of each other instead of being staggered
 * by HTTP. Going through the API leaves enough delay between requests that a
 * naive read-check-write implementation can still look correct for a single
 * seat, so this test is what actually pins the behaviour down.
 */
describe('last seat race, straight at the repository', () => {
  const app = createApp();

  it('lets exactly one of twenty simultaneous attempts take the last seat', async () => {
    const adminToken = await createAdminToken();
    const event = await createEvent(app, adminToken, { seats: 1 });
    const users = await Promise.all(Array.from({ length: 20 }, () => createUser()));
    const repository = new PgBookingRepository(getTestPool());
    const now = new Date();

    const results = await Promise.all(
      users.map((user) =>
        repository.book({ eventId: event.id, userId: user.id, tickets: 1, now })
      )
    );

    const reserved = results.filter((booking) => booking !== null);
    expect(reserved).toHaveLength(1);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 1,
      available: 0,
      bookedTickets: 1,
    });
  });

  it('hands out every seat exactly once when demand far exceeds supply', async () => {
    const adminToken = await createAdminToken();
    const event = await createEvent(app, adminToken, { seats: 25 });
    const users = await Promise.all(Array.from({ length: 60 }, () => createUser()));
    const repository = new PgBookingRepository(getTestPool());
    const now = new Date();

    const results = await Promise.all(
      users.map((user) =>
        repository.book({ eventId: event.id, userId: user.id, tickets: 1, now })
      )
    );

    const reserved = results.filter((booking) => booking !== null);
    expect(reserved).toHaveLength(25);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 25,
      available: 0,
      bookedTickets: 25,
    });
  });
});
