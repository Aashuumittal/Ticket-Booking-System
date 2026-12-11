import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser, createUserToken } from '../helpers/auth';
import { createEvent, eventPayload, insertStartedEvent } from '../helpers/events';
import { readSeats } from '../helpers/bookings';
import { MAX_TICKETS_PER_BOOKING } from '../../src/modules/bookings/bookings.schemas';

// Bookings, step 1 (RED): POST /api/events/:id/book reserves tickets.
describe('POST /api/events/:id/book', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
    userToken = await createUserToken();
  });

  const book = (eventId: string, body: Record<string, unknown>, token = userToken) =>
    request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  it('returns 201 with the booking and takes the seats', async () => {
    const event = await createEvent(app, adminToken, { seats: 100, ticketPrice: 25.5 });

    const res = await book(event.id, { tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      tickets: 2,
      unitPrice: 25.5,
      totalPrice: 51,
      status: 'confirmed',
    });
    expect(res.body.booking.id).toEqual(expect.any(String));
    expect(res.body.booking.event).toMatchObject({ id: event.id, name: event.name });
    expect(res.body.booking.bookedAt).toEqual(expect.any(String));
    expect(await readSeats(event.id)).toEqual({ total: 100, available: 98 });
  });

  it('keeps the price it was booked at when the event price changes later', async () => {
    const event = await createEvent(app, adminToken, { seats: 50, ticketPrice: 10 });
    const booked = await book(event.id, { tickets: 3 });

    await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(eventPayload({ eventCode: event.eventCode, ticketPrice: 999 }))
      .expect(200);

    const mine = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    const stored = mine.body.bookings.find(
      (b: { id: string }) => b.id === booked.body.booking.id
    );
    expect(stored).toMatchObject({ unitPrice: 10, totalPrice: 30 });
  });

  it('allows booking every remaining seat', async () => {
    const event = await createEvent(app, adminToken, { seats: 4 });

    const res = await book(event.id, { tickets: 4 });

    expect(res.status).toBe(201);
    expect(await readSeats(event.id)).toEqual({ total: 4, available: 0 });
  });

  it('returns 409 when asking for more tickets than are left', async () => {
    const event = await createEvent(app, adminToken, { seats: 3 });

    const res = await book(event.id, { tickets: 4 });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/seat/i);
    expect(await readSeats(event.id)).toEqual({ total: 3, available: 3 });
  });

  it('returns 409 for a sold out event', async () => {
    const event = await createEvent(app, adminToken, { seats: 1 });
    await book(event.id, { tickets: 1 }).expect(201);

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(await readSeats(event.id)).toEqual({ total: 1, available: 0 });
  });

  it.each([
    ['zero tickets', 0],
    ['negative tickets', -2],
    ['fractional tickets', 1.5],
    ['tickets as a string', '2'],
    ['more than the per-booking maximum', MAX_TICKETS_PER_BOOKING + 1],
  ])('returns 400 for %s and leaves the seats alone', async (_label, tickets) => {
    const event = await createEvent(app, adminToken, { seats: 100 });

    const res = await book(event.id, { tickets });

    expect(res.status).toBe(400);
    expect(await readSeats(event.id)).toEqual({ total: 100, available: 100 });
  });

  it('returns 400 when tickets is missing', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });

    const res = await book(event.id, {});

    expect(res.status).toBe(400);
  });

  it('returns 409 for an event that has already started', async () => {
    const started = await insertStartedEvent(100);

    const res = await book(started.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/started/i);
    expect(await readSeats(started.id)).toEqual({ total: 100, available: 100 });
  });

  it('returns 404 for an event that does not exist', async () => {
    const res = await book('6f1a6c7e-0000-4000-8000-000000000000', { tickets: 1 });

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed event id', async () => {
    const res = await book('not-a-uuid', { tickets: 1 });

    expect(res.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });

    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
    expect(await readSeats(event.id)).toEqual({ total: 10, available: 10 });
  });

  describe('boundaries', () => {
    it('allows exactly the per-booking maximum', async () => {
      const event = await createEvent(app, adminToken, { seats: 100 });

      const res = await book(event.id, { tickets: MAX_TICKETS_PER_BOOKING });

      expect(res.status).toBe(201);
      expect(res.body.booking.tickets).toBe(MAX_TICKETS_PER_BOOKING);
    });

    it('books a free event with a total of zero', async () => {
      const event = await createEvent(app, adminToken, { seats: 10, ticketPrice: 0 });

      const res = await book(event.id, { tickets: 2 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({ unitPrice: 0, totalPrice: 0 });
    });

    it('totals sub-unit prices exactly', async () => {
      const event = await createEvent(app, adminToken, { seats: 10, ticketPrice: 0.01 });

      const res = await book(event.id, { tickets: 3 });

      // 0.01 * 3 is 0.030000000000000002 in floating point. Integer cents
      // keep the stored total exact.
      expect(res.body.booking.totalPrice).toBe(0.03);
    });
  });

  it('records the booking against the user who made it', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const other = await createUser();

    await book(event.id, { tickets: 1 }, other.token).expect(201);

    const mine = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${other.token}`);
    expect(mine.body.bookings).toHaveLength(1);
  });
});
