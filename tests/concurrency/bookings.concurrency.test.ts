import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser } from '../helpers/auth';
import { createEvent } from '../helpers/events';
import { readSeatBalance } from '../helpers/bookings';
import { getTestPool } from '../helpers/db';

/**
 * Concurrency tests, run against real PostgreSQL.
 *
 * A mock cannot reproduce a race, so these go through the API to the real
 * database and fire requests in parallel. They are the tests that prove two
 * people cannot take the same last seat.
 */
describe('concurrent bookings', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  /** Creates n users up front, so the race itself is not slowed by signup. */
  async function createUsers(count: number): Promise<{ id: string; token: string }[]> {
    return Promise.all(Array.from({ length: count }, () => createUser()));
  }

  const book = (eventId: string, tickets: number, token: string) =>
    request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });

  it('lets exactly one of ten simultaneous requests take the last seat', async () => {
    const event = await createEvent(app, adminToken, { seats: 1 });
    const users = await createUsers(10);

    const results = await Promise.all(users.map((user) => book(event.id, 1, user.token)));

    const created = results.filter((res) => res.status === 201);
    const refused = results.filter((res) => res.status === 409);
    expect(created).toHaveLength(1);
    expect(refused).toHaveLength(9);

    const { rows } = await getTestPool().query<{ count: number }>(
      "SELECT count(*)::int AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'",
      [event.id]
    );
    expect(rows[0].count).toBe(1);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 1,
      available: 0,
      bookedTickets: 1,
    });
  });

  it('never sells more seats than an event has, with multi-ticket bookings', async () => {
    // 20 people each want 3 tickets, but only 10 seats exist, so at most 3 can win.
    const event = await createEvent(app, adminToken, { seats: 10 });
    const users = await createUsers(20);

    const results = await Promise.all(users.map((user) => book(event.id, 3, user.token)));

    const created = results.filter((res) => res.status === 201);
    expect(created.length).toBeGreaterThanOrEqual(1);
    expect(created.length).toBeLessThanOrEqual(3);

    const balance = await readSeatBalance(event.id);
    expect(balance.available).toBeGreaterThanOrEqual(0);
    expect(balance.bookedTickets).toBe(created.length * 3);
    // The invariant: nothing oversold and no seats lost.
    expect(balance.available + balance.bookedTickets).toBe(balance.total);
  });

  it('keeps the seat count correct when bookings and added seats overlap', async () => {
    const event = await createEvent(app, adminToken, { seats: 20 });
    const users = await createUsers(20);

    const bookings = users.map((user) => book(event.id, 1, user.token));
    const additions = Array.from({ length: 5 }, () =>
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 })
    );

    await Promise.all([...bookings, ...additions]);

    const balance = await readSeatBalance(event.id);
    // Five additions of ten seats must all land, none lost to a race.
    expect(balance.total).toBe(70);
    expect(balance.available).toBeGreaterThanOrEqual(0);
    expect(balance.available + balance.bookedTickets).toBe(balance.total);
  });

  it('returns the seats exactly once when the same booking is cancelled twice at once', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const [user] = await createUsers(1);
    const booked = await book(event.id, 4, user.token).expect(201);
    const bookingId = booked.body.booking.id;

    const results = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user.token}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user.token}`),
    ]);

    expect(results.filter((res) => res.status === 200)).toHaveLength(1);
    expect(results.filter((res) => res.status === 409)).toHaveLength(1);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 10,
      available: 10,
      bookedTickets: 0,
    });
  });

  it('keeps the count correct when the same user books repeatedly in parallel', async () => {
    const event = await createEvent(app, adminToken, { seats: 15 });
    const [user] = await createUsers(1);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => book(event.id, 2, user.token))
    );

    const created = results.filter((res) => res.status === 201);
    // 15 seats, two at a time: seven bookings fit, the eighth cannot.
    expect(created).toHaveLength(7);

    const balance = await readSeatBalance(event.id);
    expect(balance.bookedTickets).toBe(14);
    expect(balance.available).toBe(1);
  });
});
