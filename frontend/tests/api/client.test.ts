import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from '../../src/api/client';
import type { ApiErrorBody } from '../../src/types/api';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('API client', () => {
  it('adds a bearer token when one is available', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ events: [] }));
    const client = createApiClient({ getToken: () => 'session-token', fetcher });

    await client.get('/api/events');

    const call = fetcher.mock.calls[0];
    if (!call) {
      throw new Error('Expected the API client to call fetch.');
    }
    expect(new Headers(call[1]?.headers).get('Authorization')).toBe('Bearer session-token');
  });

  it('prefixes API paths with the configured base URL', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ events: [] }));
    const client = createApiClient({
      getToken: () => null,
      fetcher,
      baseUrl: 'https://api.example.com/',
    });

    await client.get('/api/events');

    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.example.com/api/events');
  });

  it('converts an API error body into a typed ApiError', async () => {
    const body: ApiErrorBody = {
      error: {
        code: 'DUPLICATE_EVENT_CODE',
        message: 'Event code already exists.',
        details: { field: 'code' },
      },
    };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(body, 409));
    const client = createApiClient({ getToken: () => null, fetcher });

    const error = await client.get('/api/events').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'DUPLICATE_EVENT_CODE',
      message: 'Event code already exists.',
      details: { field: 'code' },
    });
  });

  it('calls onUnauthorized exactly once for a 401 response', async () => {
    const onUnauthorized = vi.fn();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ error: { code: 'UNAUTHENTICATED', message: 'Sign in required.' } }, 401),
    );
    const client = createApiClient({ getToken: () => 'expired-token', onUnauthorized, fetcher });

    await client.get('/api/bookings/me').catch(() => undefined);

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('never sends a request body with GET', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ events: [] }));
    const client = createApiClient({ getToken: () => null, fetcher });

    await client.get('/api/events');

    const call = fetcher.mock.calls[0];
    if (!call) {
      throw new Error('Expected the API client to call fetch.');
    }
    expect(call[1]?.method).toBe('GET');
    expect(call[1]?.body).toBeUndefined();
  });
});
