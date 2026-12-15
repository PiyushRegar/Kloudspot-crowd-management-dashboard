import { env } from '@/lib/env';

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

type TokenGetter = () => string | null;
type UnauthorizedHandler = () => void;

let getToken: TokenGetter = () => null;
let onUnauthorized: UnauthorizedHandler = () => {};
let handlingUnauthorized = false;

/** Register the in-memory token provider and 401 callback from AuthProvider. */
export function configureApiAuth(
  tokenGetter: TokenGetter,
  unauthorizedHandler: UnauthorizedHandler
): void {
  getToken = tokenGetter;
  onUnauthorized = unauthorizedHandler;
  handlingUnauthorized = false;
}

/** Reset the 401 guard when a fresh session is established. */
export function resetUnauthorizedGuard(): void {
  handlingUnauthorized = false;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
    if (typeof record.errorMessage === 'string' && record.errorMessage.trim()) {
      return record.errorMessage;
    }
  }
  return fallback;
}

/**
 * Execute an HTTP request against the configured Kloudspot API base URL.
 * Automatically attaches the in-memory Bearer JWT unless `skipAuth` is set.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { body, headers: customHeaders, skipAuth = false, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (body !== undefined && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = skipAuth ? null : getToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...rest,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && token && !handlingUnauthorized) {
      handlingUnauthorized = true;
      onUnauthorized();
    }
    throw new ApiError(
      response.status,
      extractErrorMessage(payload, response.statusText || 'Request failed'),
      payload
    );
  }

  return payload as T;
}
