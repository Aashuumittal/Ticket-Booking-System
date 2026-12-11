import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUser, createUserToken } from '../helpers/auth';
import { createEvent } from '../helpers/events';
import { insertBooking } from '../helpers/bookings';
import { getTestPool } from '../helpers/db';

// Events, step 6 (RED): DELETE /api/events/:id removes an event that nobody booked.
// An event with bookings is kept, so booking history is never orphaned.
describe('DELETE /api/events/:id', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  const del = (id: string, token = adminToken) =>
    request(app).delete(`/api/events/${id}`).set('Authorization', `Bearer ${token}`);

  it('returns 204 and removes an event with no bookings', async () => {
    const event = await createEvent(app, adminToken);

    const res = await del(event.id);

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const { rows } = await getTestPool().query('SELECT 1 FROM events WHERE id = $1', [event.id]);
    expect(rows).toHaveLength(0);
  });

  it('returns 409 and keeps the event when it has a confirmed booking', async () => {
    const event = await createEvent(app, adminToken);
    const user = await createUser();
    const bookingId = await insertBooking({ userId: user.id, eventId: event.id, tickets: 2 });

    const res = await del(event.id);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/booking/i);
    const events = await getTestPool().query('SELECT 1 FROM events WHERE id = $1', [event.id]);
    const bookings = await getTestPool().query('SELECT 1 FROM bookings WHERE id = $1', [bookingId]);
    expect(events.rows).toHaveLength(1);
    expect(bookings.rows).toHaveLength(1);
  });

  it('returns 409 when the only booking is already cancelled', async () => {
    const event = await createEvent(app, adminToken);
    const user = await createUser();
    await insertBooking({ userId: user.id, eventId: event.id, status: 'cancelled' });

    const res = await del(event.id);

    // A cancelled booking is still a record of what happened, so it blocks deletion too.
    expect(res.status).toBe(409);
  });

  it('returns 404 for an event that does not exist', async () => {
    const res = await del('6f1a6c7e-0000-4000-8000-000000000000');

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed event id', async () => {
    const res = await del('not-a-uuid');

    expect(res.status).toBe(400);
  });

  it('returns 403 for a non-admin and 401 without a token', async () => {
    const event = await createEvent(app, adminToken);
    const userToken = await createUserToken();

    const forbidden = await del(event.id, userToken);
    const unauthorized = await request(app).delete(`/api/events/${event.id}`);

    expect(forbidden.status).toBe(403);
    expect(unauthorized.status).toBe(401);
  });
});
