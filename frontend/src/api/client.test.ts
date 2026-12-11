import { ApiError, api, onUnauthorized } from './client';
import { tokenStore } from './tokenStore';

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('api client', () => {
  beforeEach(() => {
    tokenStore.clear();
    vi.restoreAllMocks();
    onUnauthorized(() => undefined);
  });

  it('calls the API under /api and parses the body', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      jsonResponse(200, { events: [] })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await api.get<{ events: unknown[] }>('/events');

    expect(result).toEqual({ events: [] });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/api/events');
  });

  it('sends the stored token as a bearer header', async () => {
    tokenStore.write('a.b.c');
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);

    await api.get('/bookings/me');

    const init = fetchMock.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer a.b.c');
  });

  it('leaves empty filters out of the query string', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => jsonResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);

    await api.get('/events/search', { name: 'rock', venue: '', category: undefined, limit: 12 });

    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain('name=rock');
    expect(url).toContain('limit=12');
    expect(url).not.toContain('venue');
    expect(url).not.toContain('category');
  });

  it('raises the message the API sent, with its status', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse(409, { error: 'This event is sold out' }));

    await expect(api.post('/events/1/book', { tickets: 1 })).rejects.toMatchObject({
      status: 409,
      message: 'This event is sold out',
    });
  });

  it('falls back to a readable message when the body has none', async () => {
    vi.stubGlobal('fetch', async () => jsonResponse(500, null));

    await expect(api.get('/events')).rejects.toBeInstanceOf(ApiError);
  });

  it('reports a network failure rather than throwing a raw fetch error', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });

    await expect(api.get('/events')).rejects.toMatchObject({
      status: 0,
      message: expect.stringMatching(/could not reach the server/i),
    });
  });

  it('signs the user out when a token is rejected', async () => {
    tokenStore.write('expired.token.here');
    const signOut = vi.fn();
    onUnauthorized(signOut);
    vi.stubGlobal('fetch', async () => jsonResponse(401, { error: 'Invalid or expired token' }));

    await expect(api.get('/bookings/me')).rejects.toBeInstanceOf(ApiError);
    expect(signOut).toHaveBeenCalled();
  });

  it('does not sign out an anonymous visitor who gets a 401', async () => {
    const signOut = vi.fn();
    onUnauthorized(signOut);
    vi.stubGlobal('fetch', async () => jsonResponse(401, { error: 'Authentication required' }));

    await expect(api.get('/events')).rejects.toBeInstanceOf(ApiError);
    expect(signOut).not.toHaveBeenCalled();
  });

  it('returns nothing for a 204', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, status: 204 }) as Response);

    await expect(api.delete('/events/1')).resolves.toBeUndefined();
  });
});
