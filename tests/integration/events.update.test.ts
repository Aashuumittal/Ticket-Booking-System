import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUserToken } from '../helpers/auth';
import { createEvent, eventPayload, insertStartedEvent } from '../helpers/events';

// Events, step 5 (RED): PUT /api/events/:id replaces an event's details.
// Seats are deliberately not updatable here; add-seats is the only way to change them.
describe('PUT /api/events/:id', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  const put = (id: string, body: Record<string, unknown>, token = adminToken) =>
    request(app).put(`/api/events/${id}`).set('Authorization', `Bearer ${token}`).send(body);

  it('updates the details and returns the saved event', async () => {
    const event = await createEvent(app, adminToken);
    const startsAt = new Date(Date.now() + 14 * 86_400_000).toISOString();

    const res = await put(
      event.id,
      eventPayload({
        eventCode: event.eventCode,
        name: 'Autumn Concert',
        venue: 'Grand Theatre',
        category: 'theatre',
        startsAt,
        ticketPrice: 24.5,
      })
    );

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: event.id,
      name: 'Autumn Concert',
      venue: 'Grand Theatre',
      category: 'theatre',
      ticketPrice: 24.5,
    });
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(startsAt);
  });

  it('leaves the seat counts untouched', async () => {
    const event = await createEvent(app, adminToken, { seats: 80 });

    const res = await put(event.id, eventPayload({ eventCode: event.eventCode, seats: 5000 }));

    expect(res.status).toBe(200);
    expect(res.body.event.seatsTotal).toBe(80);
    expect(res.body.event.seatsAvailable).toBe(80);
  });

  it('allows an event to keep its own event code', async () => {
    const event = await createEvent(app, adminToken);

    const res = await put(event.id, eventPayload({ eventCode: event.eventCode, name: 'Renamed' }));

    expect(res.status).toBe(200);
    expect(res.body.event.eventCode).toBe(event.eventCode);
  });

  it('returns 409 when changing to another event code that already exists', async () => {
    const first = await createEvent(app, adminToken);
    const second = await createEvent(app, adminToken);

    const res = await put(second.id, eventPayload({ eventCode: first.eventCode }));

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('returns 400 when moving startsAt into the past', async () => {
    const event = await createEvent(app, adminToken);

    const res = await put(
      event.id,
      eventPayload({
        eventCode: event.eventCode,
        startsAt: new Date(Date.now() - 86_400_000).toISOString(),
      })
    );

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/future/i);
  });

  it('lets an event that already started keep its start time while other details change', async () => {
    const started = await insertStartedEvent();

    const res = await put(
      started.id,
      eventPayload({
        eventCode: started.eventCode,
        name: 'Corrected Name',
        startsAt: started.startsAt,
      })
    );

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe('Corrected Name');
  });

  it('returns 404 for an event that does not exist', async () => {
    const res = await put('6f1a6c7e-0000-4000-8000-000000000000', eventPayload());

    expect(res.status).toBe(404);
  });

  it('returns 400 for a malformed event id', async () => {
    const res = await put('not-a-uuid', eventPayload());

    expect(res.status).toBe(400);
  });

  it('returns 403 for a non-admin and 401 without a token', async () => {
    const event = await createEvent(app, adminToken);
    const userToken = await createUserToken();

    const forbidden = await put(event.id, eventPayload(), userToken);
    const unauthorized = await request(app).put(`/api/events/${event.id}`).send(eventPayload());

    expect(forbidden.status).toBe(403);
    expect(unauthorized.status).toBe(401);
  });
});
