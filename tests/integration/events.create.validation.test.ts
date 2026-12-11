import request from 'supertest';
import { createApp } from '../../src/app';
import { createAdminToken } from '../helpers/auth';
import { getTestPool } from '../helpers/db';

/** A valid body. Each test overrides one field to make it invalid. */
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

// Events, step 2 (RED): invalid event input is rejected with 400 and nothing is stored.
describe('POST /api/events validation', () => {
  const app = createApp();
  let token: string;

  beforeAll(async () => {
    token = await createAdminToken();
  });

  const post = (body: Record<string, unknown>) =>
    request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(body);

  it.each([
    ['a missing eventCode', { eventCode: undefined }],
    ['a blank eventCode', { eventCode: '   ' }],
    ['a blank name', { name: '  ' }],
    ['a blank venue', { venue: '' }],
    ['an unknown category', { category: 'festival' }],
    ['a missing startsAt', { startsAt: undefined }],
    ['an unparseable startsAt', { startsAt: 'next Friday' }],
    ['a negative ticketPrice', { ticketPrice: -10 }],
    ['a ticketPrice finer than cents', { ticketPrice: 19.999 }],
    ['a ticketPrice sent as a string', { ticketPrice: '1500' }],
    ['zero seats', { seats: 0 }],
    ['negative seats', { seats: -5 }],
    ['fractional seats', { seats: 2.5 }],
    ['seats sent as a string', { seats: '200' }],
  ])('returns 400 for %s', async (_label, overrides) => {
    const res = await post(validEvent(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it('does not store anything when validation fails', async () => {
    const eventCode = `EVT-REJECTED-${Date.now()}`;

    await post(validEvent({ eventCode, category: 'festival' }));

    const { rows } = await getTestPool().query('SELECT 1 FROM events WHERE event_code = $1', [
      eventCode,
    ]);
    expect(rows).toHaveLength(0);
  });

  // Events, step 3 (RED): values too large for the database must be rejected as
  // bad input, not surface as a 500. PostgreSQL INTEGER stops at 2,147,483,647,
  // and bookings store total_cents = unit_price_cents * tickets, so the price
  // cap has to leave room for a multi-ticket booking.
  describe('upper limits', () => {
    it('returns 400 for a seat count too large for the database', async () => {
      const res = await post(validEvent({ seats: 999_999_999_999 }));

      expect(res.status).toBe(400);
    });

    it('returns 400 for a ticketPrice too large for the database', async () => {
      const res = await post(validEvent({ ticketPrice: 99_999_999_999 }));

      expect(res.status).toBe(400);
    });

    it('returns 400 for an absurdly long eventCode', async () => {
      const res = await post(validEvent({ eventCode: 'C'.repeat(5000) }));

      expect(res.status).toBe(400);
    });

    it('returns 400 for an absurdly long name', async () => {
      const res = await post(validEvent({ name: 'N'.repeat(5000) }));

      expect(res.status).toBe(400);
    });
  });

  it('trims surrounding whitespace before storing text fields', async () => {
    const res = await post(validEvent({ name: '  Winter Gala  ', venue: '  Town Hall  ' }));

    expect(res.status).toBe(201);
    expect(res.body.event.name).toBe('Winter Gala');
    expect(res.body.event.venue).toBe('Town Hall');
  });
});
