import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser, createUserToken } from '../helpers/auth';
import { createEvent } from '../helpers/events';
import { insertBooking, readSeats } from '../helpers/bookings';
import { MAX_SEATS } from '../../src/modules/events/events.schemas';

// Events, step 7 (RED): POST /api/events/:id/add-seats raises capacity.
// Both seats_total and seats_available go up, in one atomic statement.
describe('POST /api/events/:id/add-seats', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  const addSeats = (id: string, body: Record<string, unknown>, token = adminToken) =>
    request(app)
      .post(`/api/events/${id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  it('raises both the total and the available seats', async () => {
    const event = await createEvent(app, adminToken, { seats: 100 });

    const res = await addSeats(event.id, { seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ seatsTotal: 150, seatsAvailable: 150 });
  });

  it('adds to the seats left rather than resetting them', async () => {
    const event = await createEvent(app, adminToken, { seats: 100 });
    const user = await createUser();
    await insertBooking({ userId: user.id, eventId: event.id, tickets: 30 });

    const res = await addSeats(event.id, { seats: 50 });

    expect(res.status).toBe(200);
    // 100 seats, 30 booked, 50 added: 150 total and 120 still available.
    expect(res.body.event).toMatchObject({ seatsTotal: 150, seatsAvailable: 120 });
  });

  it.each([
    ['zero seats', 0],
    ['negative seats', -10],
    ['fractional seats', 2.5],
    ['seats as a string', '50'],
  ])('returns 400 for %s and leaves the counts unchanged', async (_label, seats) => {
    const event = await createEvent(app, adminToken, { seats: 100 });

    const res = await addSeats(event.id, { seats });

    expect(res.status).toBe(400);
    expect(await readSeats(event.id)).toEqual({ total: 100, available: 100 });
  });

  it('returns 400 when seats is missing', async () => {
    const event = await createEvent(app, adminToken, { seats: 100 });

    const res = await addSeats(event.id, {});

    expect(res.status).toBe(400);
  });

  it('returns 409 when the addition would exceed the maximum capacity', async () => {
    const event = await createEvent(app, adminToken, { seats: 100 });

    const res = await addSeats(event.id, { seats: MAX_SEATS });

    expect(res.status).toBe(409);
    expect(await readSeats(event.id)).toEqual({ total: 100, available: 100 });
  });

  it('returns 404 for an event that does not exist', async () => {
    const res = await addSeats('6f1a6c7e-0000-4000-8000-000000000000', { seats: 10 });

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed event id', async () => {
    const res = await addSeats('not-a-uuid', { seats: 10 });

    expect(res.status).toBe(400);
  });

  it('returns 403 for a non-admin and 401 without a token', async () => {
    const event = await createEvent(app, adminToken, { seats: 100 });
    const userToken = await createUserToken();

    const forbidden = await addSeats(event.id, { seats: 10 }, userToken);
    const unauthorized = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 10 });

    expect(forbidden.status).toBe(403);
    expect(unauthorized.status).toBe(401);
    expect(await readSeats(event.id)).toEqual({ total: 100, available: 100 });
  });
});
