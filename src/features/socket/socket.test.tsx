import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { io } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';
import { mockIoState } from '@/test/setup';
import type { Site } from '@/types/site';

function createTestJwt(ttlSeconds: number = 3600): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const payload = btoa(
    JSON.stringify({
      sub: 'u-1',
      email: 'operator@example.com',
      name: 'Socket Tester',
      role: 'user',
      iat: nowSec,
      exp: nowSec + ttlSeconds,
    })
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.sig`;
}

const SITES: Site[] = [
  {
    siteId: 'site-dubai',
    name: 'Dubai Mall',
    city: 'Dubai',
    country: 'UAE',
    timezone: 'Asia/Dubai',
    zones: [],
  },
  {
    siteId: 'site-tokyo',
    name: 'Tokyo Station',
    city: 'Tokyo',
    country: 'Japan',
    timezone: 'Asia/Tokyo',
    zones: [],
  },
];

function mockBackendApis(jwt: string) {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/api/auth/login')) {
      return Promise.resolve(
        new Response(JSON.stringify({ token: jwt }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    if (url.endsWith('/api/sites')) {
      return Promise.resolve(
        new Response(JSON.stringify(SITES), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    return Promise.resolve(
      new Response(
        JSON.stringify({
          ...body,
          footfall: 250,
          avgDwellMinutes: 12,
          dwellRecords: 20,
          timezone: 'Asia/Dubai',
          buckets: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
  });
}

function renderWithSocket(useStrictMode = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SiteProvider>
          <SocketProvider>
            <MemoryRouter initialEntries={['/overview']}>
              <AppRouter />
            </MemoryRouter>
          </SocketProvider>
        </SiteProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
  return render(useStrictMode ? <StrictMode>{tree}</StrictMode> : tree);
}

async function signIn() {
  fireEvent.change(screen.getByLabelText(/log in/i), {
    target: { value: 'operator@example.com' },
  });
  fireEvent.change(screen.getByLabelText(/^password/i), {
    target: { value: 'secret1234' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^login$/i }));
}

describe('Real-Time Socket.IO Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIoState.sockets = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('connects with auth: { token }, handles StrictMode without leaked listeners, and cleans up on logout', async () => {
    const jwt = createTestJwt();
    mockBackendApis(jwt);

    renderWithSocket(true);

    // Must not connect before authentication
    expect(io).not.toHaveBeenCalled();

    await signIn();

    await waitFor(() => {
      expect(io).toHaveBeenCalled();
    });

    // Verify auth: { token } and default /socket.io/ path (never query string)
    const lastCall = vi.mocked(io).mock.calls.at(-1);
    expect(lastCall?.[1]).toMatchObject({
      path: '/socket.io/',
      auth: { token: jwt },
      autoConnect: false,
    });

    // StrictMode mounts/unmounts once: earlier socket must have disconnected and cleaned up listeners
    if (mockIoState.sockets.length > 1) {
      expect(mockIoState.sockets[0].disconnect).toHaveBeenCalled();
      expect(mockIoState.sockets[0].__listenerCount('live_occupancy')).toBe(0);
    }

    const activeSocket = mockIoState.lastSocket;
    expect(activeSocket.__listenerCount('live_occupancy')).toBe(1);
    expect(activeSocket.__listenerCount('alert')).toBe(1);

    // Manual logout disconnects and removes listeners
    const logoutButton = await screen.findByRole('button', { name: /logout/i });
    fireEvent.click(logoutButton);
    await waitFor(() => {
      expect(activeSocket.disconnect).toHaveBeenCalled();
    });
    expect(activeSocket.__listenerCount('live_occupancy')).toBe(0);
    expect(activeSocket.__listenerCount('alert')).toBe(0);
  });

  it('filters live_occupancy by siteId, prevents stale site display, and handles disconnect/reconnect', async () => {
    const jwt = createTestJwt();
    mockBackendApis(jwt);

    renderWithSocket(false);
    await signIn();

    await waitFor(() => {
      expect(mockIoState.sockets.length).toBe(1);
    });
    const socket = mockIoState.lastSocket;

    act(() => {
      socket.__emit('connect');
    });

    await waitFor(() => {
      expect(screen.getByText(/awaiting next occupancy event/i)).toBeInTheDocument();
    });

    // Emit live_occupancy for Dubai Mall and another site
    act(() => {
      socket.__emit('live_occupancy', {
        ts: Date.UTC(2026, 11, 15, 10, 0, 0),
        siteId: 'site-dubai',
        siteOccupancy: 734,
        zoneId: 'z-1',
        zoneOccupancy: 120,
      });
      socket.__emit('live_occupancy', {
        ts: Date.UTC(2026, 11, 15, 10, 0, 5),
        siteId: 'other-site',
        siteOccupancy: 999,
      });
    });

    expect(screen.getByText('734')).toBeInTheDocument();
    expect(screen.queryByText('999')).not.toBeInTheDocument();

    // Switch to Tokyo Station -> must NOT briefly or permanently show Dubai's 734
    fireEvent.click(screen.getByRole('button', { name: /select site/i }));
    fireEvent.click(screen.getByRole('option', { name: /tokyo station/i }));

    await waitFor(() => {
      expect(screen.queryByText('734')).not.toBeInTheDocument();
      expect(screen.getByText(/awaiting next occupancy event/i)).toBeInTheDocument();
    });

    // Disconnect -> shows Reconnecting state instead of stale/fake count
    act(() => {
      socket.__emit('disconnect', 'transport close');
    });
    expect(screen.getByText('Reconnecting')).toBeInTheDocument();
  });

  it('filters alerts by siteId, deduplicates eventIds, and supports mark read & clear', async () => {
    const jwt = createTestJwt();
    mockBackendApis(jwt);

    renderWithSocket(false);
    await signIn();

    await waitFor(() => {
      expect(mockIoState.sockets.length).toBe(1);
    });
    const socket = mockIoState.lastSocket;

    act(() => {
      socket.__emit('connect');
      socket.__emit('alert', {
        ts: Date.UTC(2026, 11, 15, 10, 15, 0),
        eventId: 'evt-dubai-1',
        direction: 'entry',
        personName: 'Jennie Blanda',
        severity: 'high',
        zoneName: 'Dubai Mall HIGH Zone',
        siteId: 'site-dubai',
      });
      // Duplicate eventId should be ignored
      socket.__emit('alert', {
        ts: Date.UTC(2026, 11, 15, 10, 15, 0),
        eventId: 'evt-dubai-1',
        direction: 'entry',
        personName: 'Jennie Blanda',
        severity: 'high',
        zoneName: 'Dubai Mall HIGH Zone',
        siteId: 'site-dubai',
      });
      // Alert for Tokyo should not appear in Dubai's unread count
      socket.__emit('alert', {
        ts: Date.UTC(2026, 11, 15, 10, 16, 0),
        eventId: 'evt-tokyo-1',
        direction: 'exit',
        personName: 'Kenji Sato',
        severity: 'low',
        zoneName: 'Tokyo Station LOW Zone',
        siteId: 'site-tokyo',
      });
    });

    // Unread count should be 1 once sites resolve and default site is selected
    const bellButton = await screen.findByRole('button', { name: /notifications \(1 unread\)/i });
    fireEvent.click(bellButton);

    expect(screen.getByText(/Jennie Blanda Entered/i)).toBeInTheDocument();
    expect(screen.getByText('Dubai Mall HIGH Zone')).toBeInTheDocument();
    expect(screen.queryByText(/Kenji Sato/i)).not.toBeInTheDocument();

    // Mark all read
    fireEvent.click(screen.getByRole('button', { name: /mark read/i }));
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();

    // Clear alerts
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(screen.getByText(/no alerts for dubai mall/i)).toBeInTheDocument();

    // Switch to Tokyo Station -> Kenji Sato alert is present there
    fireEvent.click(screen.getByRole('button', { name: /close alerts/i }));
    fireEvent.click(screen.getByRole('button', { name: /select site/i }));
    fireEvent.click(screen.getByRole('option', { name: /tokyo station/i }));
    fireEvent.click(await screen.findByRole('button', { name: /notifications \(1 unread\)/i }));
    expect(await screen.findByText(/Kenji Sato Exited/i)).toBeInTheDocument();
  });

  it('disconnects socket automatically when JWT expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const jwt = createTestJwt(10);
    mockBackendApis(jwt);

    renderWithSocket(false);
    await signIn();

    await waitFor(() => {
      expect(mockIoState.sockets.length).toBe(1);
    });
    const activeSocket = mockIoState.lastSocket;

    act(() => {
      vi.advanceTimersByTime(10_500);
    });

    await waitFor(() => {
      expect(activeSocket.disconnect).toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent(/session has expired/i);
    });
  });
});
