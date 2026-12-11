import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser } from '../helpers/auth';
import { createEvent } from '../helpers/events';

// Bookings, step 3 (RED): GET /api/bookings/me returns only the signed-in
// user's own bookings, including cancelled ones, newest first.
describe('GET /api/bookings/me', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  const book = (eventId: string, tickets: number, token: string) =>
    request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });

  const mine = (token: string, query = '') =>
    request(app).get(`/api/bookings/me${query}`).set('Authorization', `Bearer ${token}`);

  it('returns an empty list for a user who has not booked anything', async () => {
    const user = await createUser();

    const res = await mine(user.token);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it('returns only the signed-in user bookings', async () => {
    const event = await createEvent(app, adminToken, { seats: 50 });
    const user = await createUser();
    const other = await createUser();
    await book(event.id, 2, user.token).expect(201);
    await book(event.id, 5, other.token).expect(201);

    const res = await mine(user.token);

    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].tickets).toBe(2);
  });

  it('includes the event details needed to show the booking', async () => {
    const event = await createEvent(app, adminToken, {
      seats: 20,
      name: 'Winter Gala',
      venue: 'Town Hall',
      category: 'theatre',
      ticketPrice: 12.5,
    });
    const user = await createUser();
    await book(event.id, 2, user.token).expect(201);

    const res = await mine(user.token);

    const booking = res.body.bookings[0];
    expect(booking).toMatchObject({
      tickets: 2,
      unitPrice: 12.5,
      totalPrice: 25,
      status: 'confirmed',
      cancelledAt: null,
    });
    expect(booking.event).toMatchObject({
      id: event.id,
      eventCode: event.eventCode,
      name: 'Winter Gala',
      venue: 'Town Hall',
      category: 'theatre',
    });
    expect(booking).not.toHaveProperty('unitPriceCents');
    expect(booking).not.toHaveProperty('totalCents');
  });

  it('keeps cancelled bookings in the list, with their status', async () => {
    const event = await createEvent(app, adminToken, { seats: 20 });
    const user = await createUser();
    const keep = await book(event.id, 1, user.token).expect(201);
    const drop = await book(event.id, 2, user.token).expect(201);
    await request(app)
      .post(`/api/bookings/${drop.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200);

    const res = await mine(user.token);

    const byId = new Map(
      res.body.bookings.map((b: { id: string; status: string }) => [b.id, b.status])
    );
    expect(byId.get(keep.body.booking.id)).toBe('confirmed');
    expect(byId.get(drop.body.booking.id)).toBe('cancelled');
    expect(res.body.bookings).toHaveLength(2);
  });

  it('lists the newest booking first', async () => {
    const event = await createEvent(app, adminToken, { seats: 20 });
    const user = await createUser();
    const first = await book(event.id, 1, user.token).expect(201);
    const second = await book(event.id, 2, user.token).expect(201);

    const res = await mine(user.token);

    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([
      second.body.booking.id,
      first.body.booking.id,
    ]);
  });

  it('accepts limit and offset for paging', async () => {
    const event = await createEvent(app, adminToken, { seats: 20 });
    const user = await createUser();
    await book(event.id, 1, user.token).expect(201);
    await book(event.id, 1, user.token).expect(201);
    await book(event.id, 1, user.token).expect(201);

    const firstPage = await mine(user.token, '?limit=2');
    const secondPage = await mine(user.token, '?limit=2&offset=2');

    expect(firstPage.body.bookings).toHaveLength(2);
    expect(secondPage.body.bookings).toHaveLength(1);
  });

  it('returns 400 for an invalid limit', async () => {
    const user = await createUser();

    const res = await mine(user.token, '?limit=0');

    expect(res.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/bookings/me');

    expect(res.status).toBe(401);
  });
});
