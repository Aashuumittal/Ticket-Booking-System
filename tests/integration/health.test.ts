import request from 'supertest';
import { createApp } from '../../src/app';

// Phase 0, step 1 (RED): the health endpoint should report that the service is up.
// This test fails until src/app.ts exists and serves GET /health.
describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const app = createApp();

    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
