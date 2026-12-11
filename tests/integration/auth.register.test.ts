import request from 'supertest';
import { createApp } from '../../src/app';

// Phase 1, step 3 (RED): registering with a valid email and password creates a user
// and responds with 201 and the new user's public details.
// Fails until POST /api/auth/register exists.
describe('POST /api/auth/register', () => {
  it('returns 201 and the created user', async () => {
    const app = createApp();
    // Unique email so the test can run repeatedly against the same database.
    const email = `user-${Date.now()}@example.com`;

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'correct-horse-battery' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email, role: 'user' });
    expect(res.body.user.id).toEqual(expect.any(String));
  });
});
