import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser } from '../helpers/auth';
import { createEvent, insertStartedEvent } from '../helpers/events';
import { insertBooking, readSeatBalance } from '../helpers/bookings';

// Bookings, step 2 (RED): POST /api/bookings/:id/cancel.
// Only the owner may cancel, only before the event starts, and only once.
describe('POST /api/bookings/:id/cancel', () => {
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

  const cancel = (bookingId: string, token: string) =>
    request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${token}`);

  it('cancels the booking and gives the seats back', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const user = await createUser();
    const booked = await book(event.id, 3, user.token).expect(201);

    const res = await cancel(booked.body.booking.id, user.token);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'cancelled', tickets: 3 });
    expect(res.body.booking.cancelledAt).toEqual(expect.any(String));
    expect(await readSeatBalance(event.id)).toEqual({
      total: 10,
      available: 10,
      bookedTickets: 0,
    });
  });

  it('frees the seats for someone else to book', async () => {
    const event = await createEvent(app, adminToken, { seats: 2 });
    const first = await createUser();
    const second = await createUser();
    const booked = await book(event.id, 2, first.token).expect(201);
    await book(event.id, 1, second.token).expect(409);

    await cancel(booked.body.booking.id, first.token).expect(200);

    await book(event.id, 1, second.token).expect(201);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 2,
      available: 1,
      bookedTickets: 1,
    });
  });

  it('returns 409 when cancelled a second time, and returns the seats only once', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const user = await createUser();
    const booked = await book(event.id, 4, user.token).expect(201);
    await cancel(booked.body.booking.id, user.token).expect(200);

    const res = await cancel(booked.body.booking.id, user.token);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already been cancelled/i);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 10,
      available: 10,
      bookedTickets: 0,
    });
  });

  it('returns 403 when someone else tries to cancel it, leaving it confirmed', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const owner = await createUser();
    const stranger = await createUser();
    const booked = await book(event.id, 2, owner.token).expect(201);

    const res = await cancel(booked.body.booking.id, stranger.token);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/your own/i);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 10,
      available: 8,
      bookedTickets: 2,
    });
  });

  it('refuses an admin cancelling on a user behalf, since the spec allows only the owner', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const owner = await createUser();
    const booked = await book(event.id, 1, owner.token).expect(201);

    const res = await cancel(booked.body.booking.id, adminToken);

    expect(res.status).toBe(403);
  });

  it('returns 409 once the event has started', async () => {
    const started = await insertStartedEvent(50);
    const user = await createUser();
    const bookingId = await insertBooking({
      userId: user.id,
      eventId: started.id,
      tickets: 2,
    });

    const res = await cancel(bookingId, user.token);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/started/i);
    // The seats stay with the booking.
    expect(await readSeatBalance(started.id)).toEqual({
      total: 50,
      available: 48,
      bookedTickets: 2,
    });
  });

  it('returns 404 for a booking that does not exist', async () => {
    const user = await createUser();

    const res = await cancel('6f1a6c7e-0000-4000-8000-000000000000', user.token);

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed booking id', async () => {
    const user = await createUser();

    const res = await cancel('not-a-uuid', user.token);

    expect(res.status).toBe(400);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(app, adminToken, { seats: 10 });
    const user = await createUser();
    const booked = await book(event.id, 1, user.token).expect(201);

    const res = await request(app).post(`/api/bookings/${booked.body.booking.id}/cancel`);

    expect(res.status).toBe(401);
    expect(await readSeatBalance(event.id)).toEqual({
      total: 10,
      available: 9,
      bookedTickets: 1,
    });
  });
});
