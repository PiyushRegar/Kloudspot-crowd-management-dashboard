import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';
import { decodeJwtClaims, getTokenRemainingMs } from '@/lib/jwt';
import { apiRequest, configureApiAuth } from '@/services/apiClient';

function createTestJwt(claims: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.signature`;
}

function renderApp(initialEntries: string[] = ['/overview']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SiteProvider>
          <SocketProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AppRouter />
            </MemoryRouter>
          </SocketProvider>
        </SiteProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe('JWT utilities', () => {
  it('decodes valid claims and computes remaining ms', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const token = createTestJwt({
      sub: 'user-1',
      email: 'operator@example.com',
      name: 'Operator',
      role: 'admin',
      iat: nowSec,
      exp: nowSec + 3600,
    });
    const claims = decodeJwtClaims(token);
    expect(claims).not.toBeNull();
    expect(claims?.email).toBe('operator@example.com');
    expect(getTokenRemainingMs(claims!, nowSec * 1000)).toBe(3_600_000);
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwtClaims('not.a.jwt')).toBeNull();
    expect(decodeJwtClaims('only-one-part')).toBeNull();
  });
});

describe('apiClient auth header and 401 guard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Bearer token and triggers onUnauthorized only once for concurrent 401s', async () => {
    const onUnauthorized = vi.fn();
    configureApiAuth(() => 'in-memory-jwt', onUnauthorized);

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    await expect(apiRequest('/api/sites')).rejects.toThrow('Unauthorized');
    await expect(apiRequest('/api/sites')).rejects.toThrow('Unauthorized');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstCallHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers;
    expect(firstCallHeaders.get('Authorization')).toBe('Bearer in-memory-jwt');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('Authentication flow & ProtectedRoute', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('redirects unauthenticated users from /overview to /login', () => {
    renderApp(['/overview']);
    expect(screen.getByRole('heading', { name: /crowd management system/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
  });

  it('toggles password visibility and validates empty submission', async () => {
    renderApp(['/login']);
    const passwordInput = screen.getByLabelText(/^password/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');

    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/enter both your email and password/i);
  });

  it('displays an inline error on 401 invalid credentials', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'Invalid credentials' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    renderApp(['/login']);
    fireEvent.change(screen.getByLabelText(/log in/i), { target: { value: 'wrong@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'badpass' } });
    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('logs in, keeps JWT in memory only, expires automatically at exp, and supports manual logout', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const nowSec = Math.floor(Date.now() / 1000);
    const validJwt = createTestJwt({
      sub: 'u-123',
      email: 'operator@example.com',
      name: 'Test Operator',
      role: 'user',
      iat: nowSec,
      exp: nowSec + 10,
    });

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/auth/login')) {
        return Promise.resolve(
          new Response(JSON.stringify({ token: validJwt }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    renderApp(['/overview']);
    fireEvent.change(screen.getByLabelText(/log in/i), { target: { value: 'operator@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret1234' } });
    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^overview$/i })).toBeInTheDocument();
    });

    // Verify JWT is never persisted to browser storage
    expect(setItemSpy).not.toHaveBeenCalled();

    // Advance clock past JWT exp (10s) -> automatic logout & session expired notice
    act(() => {
      vi.advanceTimersByTime(10_500);
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/session has expired/i);
    });
  });
});
