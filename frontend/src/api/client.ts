import type { ApiErrorBody } from '../types/api';

export interface ApiClientOptions {
  getToken: () => string | null;
  onUnauthorized?: () => void;
  fetcher?: typeof fetch;
  baseUrl?: string;
}

/** Represents a non-success API response with its status and server error details. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, error: ApiErrorBody['error']) {
    super(error.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = error.code;
    this.details = error.details;
  }
}

function errorPayload(payload: unknown): ApiErrorBody['error'] {
  if (typeof payload !== 'object' || payload === null || !('error' in payload)) {
    return { code: 'INTERNAL_SERVER_ERROR', message: 'The request could not be completed.' };
  }

  const error = payload.error;
  if (typeof error !== 'object' || error === null || !('code' in error) || !('message' in error)) {
    return { code: 'INTERNAL_SERVER_ERROR', message: 'The request could not be completed.' };
  }

  if (typeof error.code !== 'string' || typeof error.message !== 'string') {
    return { code: 'INTERNAL_SERVER_ERROR', message: 'The request could not be completed.' };
  }

  return {
    code: error.code,
    message: error.message,
    ...('details' in error ? { details: error.details } : {}),
  };
}

/** Creates an API client with injectable token, unauthorized callback, and fetch implementation. */
export function createApiClient(options: ApiClientOptions) {
  const baseUrl = options.baseUrl?.replace(/\/+$/, '') ?? '';

  async function send<T>(path: string, method: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    const token = options.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const request: RequestInit = { method, headers, ...(signal ? { signal } : {}) };
    if (method !== 'GET' && body !== undefined) {
      headers.set('Content-Type', 'application/json');
      request.body = JSON.stringify(body);
    }

    const response = await (options.fetcher ?? fetch)(`${baseUrl}${path}`, request);
    if (response.status === 401) {
      options.onUnauthorized?.();
    }
    if (response.status === 204) {
      return undefined as T;
    }

    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      throw new ApiError(response.status, errorPayload(payload));
    }
    return payload as T;
  }

  return {
    get<T>(path: string, requestOptions?: { signal?: AbortSignal }): Promise<T> {
      return send<T>(path, 'GET', undefined, requestOptions?.signal);
    },
    post<T>(path: string, body?: unknown): Promise<T> {
      return send<T>(path, 'POST', body);
    },
    put<T>(path: string, body: unknown): Promise<T> {
      return send<T>(path, 'PUT', body);
    },
    delete<T>(path: string): Promise<T> {
      return send<T>(path, 'DELETE');
    },
  };
}

export const apiClient = createApiClient({
  getToken: () => (typeof localStorage === 'undefined' ? null : localStorage.getItem('token')),
  baseUrl: import.meta.env.VITE_API_URL,
});
