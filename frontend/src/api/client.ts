import { tokenStore } from './tokenStore';

const BASE_URL = import.meta.env.VITE_API_URL ?? '';

/** An error carrying the status and the message the API sent. */
export class ApiError extends Error {
  // Declared and assigned explicitly: the Vite template enables
  // erasableSyntaxOnly, which disallows constructor parameter properties.
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

let handleUnauthorized: (() => void) | null = null;

/** Lets the auth layer sign the user out when a token stops being accepted. */
export function onUnauthorized(handler: () => void): void {
  handleUnauthorized = handler;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.read();

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    // fetch only rejects when the request never reached the server.
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }

  // An expired or rejected token should end the session rather than leave the
  // interface half working.
  if (response.status === 401 && token) {
    handleUnauthorized?.();
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(response.status, body?.error ?? `Request failed (${response.status})`);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/** Drops empty values, so unused filters are left out of the query string. */
function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const api = {
  get: <T>(path: string, params?: Record<string, string | number | undefined>) =>
    request<T>(`${path}${params ? toQuery(params) : ''}`),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
