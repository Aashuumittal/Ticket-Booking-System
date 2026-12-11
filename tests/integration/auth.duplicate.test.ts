import request from 'supertest';
import { createApp } from '../../src/app';

// Phase 1, step 5 (RED): registering an email that already exists returns 409 with a clear error.
// Currently the database's unique constraint fails and the request returns 500.
describe('POST /api/auth/register with a duplicate email', () => {
  it('returns 409 with a clear error message', async () => {
    const app = createApp();
    const email = `dup-${Date.now()}@example.com`;

    await request(app).post('/api/auth/register').send({ email, password: 'first-password-1' }).expect(201);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'second-password-2' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('treats emails case-insensitively', async () => {
    const app = createApp();
    const email = `Case-${Date.now()}@Example.com`;

    await request(app).post('/api/auth/register').send({ email, password: 'first-password-1' }).expect(201);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: email.toUpperCase(), password: 'second-password-2' });

    expect(res.status).toBe(409);
  });
});
