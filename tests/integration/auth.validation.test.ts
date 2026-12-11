import request from 'supertest';
import { createApp } from '../../src/app';
import { getTestPool } from '../helpers/db';

// Phase 1, step 6 (RED): invalid registration input is rejected with 400 and nothing is stored.
describe('POST /api/auth/register validation', () => {
  const app = createApp();

  it.each([
    ['an invalid email', { email: 'not-an-email', password: 'long-enough-password' }],
    ['a password shorter than 8 characters', { email: 'ok@example.com', password: 'short' }],
    ['a missing email', { password: 'long-enough-password' }],
    ['a missing password', { email: 'ok@example.com' }],
  ])('returns 400 for %s', async (_label, body) => {
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it('does not store a user when validation fails', async () => {
    const email = `invalid-${Date.now()}@example.com`;

    await request(app).post('/api/auth/register').send({ email, password: 'short' });

    const { rows } = await getTestPool().query('SELECT 1 FROM users WHERE email = $1', [email]);
    expect(rows).toHaveLength(0);
  });
});
