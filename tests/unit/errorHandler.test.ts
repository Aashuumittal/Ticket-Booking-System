import { Request, Response } from 'express';
import { errorHandler } from '../../src/middleware/errorHandler';
import { ConflictError, NotFoundError } from '../../src/shared/errors';

/** A minimal response double that records what the handler sent. */
function fakeResponse(): Response & { sent: { status?: number; body?: unknown } } {
  const sent: { status?: number; body?: unknown } = {};
  const res = {
    sent,
    status(code: number) {
      sent.status = code;
      return this;
    },
    json(body: unknown) {
      sent.body = body;
      return this;
    },
  };
  return res as unknown as Response & { sent: typeof sent };
}

describe('errorHandler', () => {
  const req = {} as Request;
  const next = () => undefined;

  it('uses the status and message of a known error', () => {
    const res = fakeResponse();

    errorHandler(new ConflictError('This event is sold out'), req, res, next);

    expect(res.sent).toEqual({ status: 409, body: { error: 'This event is sold out' } });
  });

  it('keeps each error type status', () => {
    const res = fakeResponse();

    errorHandler(new NotFoundError('Event not found'), req, res, next);

    expect(res.sent.status).toBe(404);
  });

  it('hides the detail of an unexpected error behind a 500', () => {
    const res = fakeResponse();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    errorHandler(new Error('connect ECONNREFUSED 10.0.0.5:5432'), req, res, next);

    expect(res.sent).toEqual({ status: 500, body: { error: 'Internal server error' } });
    // The original message is logged for the operator but never sent to the client.
    expect(JSON.stringify(res.sent.body)).not.toContain('ECONNREFUSED');
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it('handles something thrown that is not an Error at all', () => {
    const res = fakeResponse();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    errorHandler('just a string', req, res, next);

    expect(res.sent.status).toBe(500);
    logged.mockRestore();
  });
});
