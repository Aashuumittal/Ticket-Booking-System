import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';

// Phase 1, step 7 (RED): logging in with correct credentials returns a signed JWT
// that identifies the user and their role.
describe('POST /api/auth/login', () => {
  it('returns a signed token for correct credentials', async () => {
    const app = createApp();
    const email = `login-${Date.now()}@example.com`;
    const password = 'correct-horse-battery';

    const registered = await request(app)
      .post('/api/auth/register')
      .send({ email, password })
      .expect(201);

    const res = await request(app).post('/api/auth/login').send({ email, password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));

    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET as string) as jwt.JwtPayload;
    expect(payload.sub).toBe(registered.body.user.id);
    expect(payload.role).toBe('user');
  });
});
