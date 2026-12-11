import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken, createUserToken } from '../helpers/auth';
import { getTestPool } from '../helpers/db';

function validEvent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'Summer Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    ticketPrice: 1500,
    seats: 200,
    ...overrides,
  };
}

// Events, step 4 (RED): the remaining rules for creating an event.
describe('POST /api/events rules', () => {
  const app = createApp();
  let adminToken: string;

  beforeAll(async () => {
    adminToken = await createAdminToken();
  });

  const postAsAdmin = (body: Record<string, unknown>) =>
    request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(body);

  describe('no events in the past', () => {
    it('returns 400 when startsAt has already passed', async () => {
      const res = await postAsAdmin(
        validEvent({ startsAt: new Date(Date.now() - 86_400_000).toISOString() })
      );

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/future/i);
    });

    it('does not store an event whose startsAt has passed', async () => {
      const eventCode = `EVT-PAST-${Date.now()}`;

      await postAsAdmin(
        validEvent({ eventCode, startsAt: new Date(Date.now() - 1000).toISOString() })
      );

      const { rows } = await getTestPool().query('SELECT 1 FROM events WHERE event_code = $1', [
        eventCode,
      ]);
      expect(rows).toHaveLength(0);
    });
  });

  describe('unique event code', () => {
    it('returns 409 when the event code already exists', async () => {
      const eventCode = `EVT-DUP-${Date.now()}`;
      await postAsAdmin(validEvent({ eventCode })).expect(201);

      const res = await postAsAdmin(validEvent({ eventCode, name: 'A Different Event' }));

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists/i);
    });

    it('leaves the original event unchanged after a rejected duplicate', async () => {
      const eventCode = `EVT-DUP2-${Date.now()}`;
      await postAsAdmin(validEvent({ eventCode, name: 'Original Name' })).expect(201);

      await postAsAdmin(validEvent({ eventCode, name: 'Overwritten Name' }));

      const { rows } = await getTestPool().query<{ name: string }>(
        'SELECT name FROM events WHERE event_code = $1',
        [eventCode]
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].name).toBe('Original Name');
    });
  });

  describe('admin only', () => {
    it('returns 403 for a signed-in non-admin user', async () => {
      const userToken = await createUserToken();

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEvent());

      expect(res.status).toBe(403);
    });

    it('returns 401 when no token is sent', async () => {
      const res = await request(app).post('/api/events').send(validEvent());

      expect(res.status).toBe(401);
    });
  });
});
