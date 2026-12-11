import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken } from '../helpers/auth';

// Events, step 1 (RED): an admin can create an event. The response is 201 and
// includes the saved event, with all seats initially available.
describe('POST /api/events', () => {
  it('lets an admin create an event and returns 201 with the saved event', async () => {
    const app = createApp();
    const token = await createAdminToken();
    const eventCode = `EVT-${Date.now()}`;
    const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode,
        name: 'Summer Concert',
        venue: 'City Arena',
        category: 'concert',
        startsAt,
        ticketPrice: 1500,
        seats: 200,
      });

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode,
      name: 'Summer Concert',
      venue: 'City Arena',
      category: 'concert',
      ticketPrice: 1500,
      seatsTotal: 200,
      seatsAvailable: 200,
    });
    expect(res.body.event.id).toEqual(expect.any(String));
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(startsAt);
    // Prices are decimal at the API boundary, integer cents in the database.
    expect(res.body.event).not.toHaveProperty('ticketPriceCents');
  });

  it('stores a price with paise/cents exactly', async () => {
    const app = createApp();
    const token = await createAdminToken();

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventCode: `EVT-DEC-${Date.now()}`,
        name: 'Indie Night',
        venue: 'Basement Club',
        category: 'concert',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        ticketPrice: 19.99,
        seats: 50,
      });

    expect(res.status).toBe(201);
    // 19.99 * 100 is 1998.9999999999998 in floating point, so this fails
    // unless the conversion rounds instead of truncating.
    expect(res.body.event.ticketPrice).toBe(19.99);
  });
});
