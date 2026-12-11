import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUserToken } from '../helpers/auth';
import { createEvent, insertStartedEvent } from '../helpers/events';

// Events, step 8 (RED): GET /api/events lists upcoming events only.
// The spec groups the event routes under "Protected", so listing needs a
// signed-in user, though any role will do.
describe('GET /api/events', () => {
  const app = createApp();
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
    userToken = await createUserToken();

    // Seeded out of order on purpose, to prove the endpoint sorts them.
    await createEvent(app, adminToken, {
      name: 'Later Show',
      startsAt: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      ticketPrice: 99.5,
    });
    await createEvent(app, adminToken, {
      name: 'Sooner Show',
      startsAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
    });
    await createEvent(app, adminToken, {
      name: 'Middle Show',
      startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    });
    await insertStartedEvent();
  });

  const list = (query = '', token = userToken) =>
    request(app).get(`/api/events${query}`).set('Authorization', `Bearer ${token}`);

  it('returns upcoming events ordered by start time', async () => {
    const res = await list();

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { name: string }) => e.name)).toEqual([
      'Sooner Show',
      'Middle Show',
      'Later Show',
    ]);
  });

  it('leaves out events that have already started', async () => {
    const res = await list();

    expect(res.body.events.map((e: { name: string }) => e.name)).not.toContain('Last Night');
  });

  it('returns prices as decimals, with no cents field', async () => {
    const res = await list();

    const later = res.body.events.find((e: { name: string }) => e.name === 'Later Show');
    expect(later.ticketPrice).toBe(99.5);
    expect(later).not.toHaveProperty('ticketPriceCents');
  });

  it('accepts limit and offset for paging', async () => {
    const firstPage = await list('?limit=2');
    const secondPage = await list('?limit=2&offset=2');

    expect(firstPage.body.events.map((e: { name: string }) => e.name)).toEqual([
      'Sooner Show',
      'Middle Show',
    ]);
    expect(secondPage.body.events.map((e: { name: string }) => e.name)).toEqual(['Later Show']);
  });

  it.each([
    ['a limit that is not a number', '?limit=many'],
    ['a limit of zero', '?limit=0'],
    ['a limit above the maximum', '?limit=1000'],
    ['a negative offset', '?offset=-1'],
  ])('returns 400 for %s', async (_label, query) => {
    const res = await list(query);

    expect(res.status).toBe(400);
  });

  it('lets an admin list events too', async () => {
    const res = await list('', adminToken);

    expect(res.status).toBe(200);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/events');

    expect(res.status).toBe(401);
  });
});
