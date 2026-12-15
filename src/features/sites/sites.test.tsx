import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';
import type { Site } from '@/types/site';

function createTestJwt(): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const payload = btoa(
    JSON.stringify({
      sub: 'u-1',
      email: 'operator@example.com',
      name: 'Site Operator',
      role: 'user',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.sig`;
}

const SAMPLE_SITES: Site[] = [
  {
    siteId: 'site-uuid-1',
    name: 'Alpha Venue',
    city: 'Dubai',
    country: 'UAE',
    timezone: 'Asia/Dubai',
    zones: [{ zoneId: 'z-1', name: 'Alpha HIGH Zone', securityLevel: 'high' }],
  },
  {
    siteId: 'site-uuid-2',
    name: 'Beta Terminal',
    city: 'Tokyo',
    country: 'Japan',
    timezone: 'Asia/Tokyo',
    zones: [{ zoneId: 'z-2', name: 'Beta LOW Zone', securityLevel: 'low' }],
  },
];

function renderShellApp(initialEntries: string[] = ['/overview']) {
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

async function signIn() {
  fireEvent.change(screen.getByLabelText(/log in/i), {
    target: { value: 'operator@example.com' },
  });
  fireEvent.change(screen.getByLabelText(/^password/i), {
    target: { value: 'secret1234' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^login$/i }));
}

describe('Dashboard Shell & Site Selection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('protects /entries route when unauthenticated', () => {
    renderShellApp(['/entries']);
    expect(screen.getByRole('heading', { name: /crowd management system/i })).toBeInTheDocument();
  });

  it('loads sites after login, selects default site, switches sites, and navigates to /entries', async () => {
    const jwt = createTestJwt();
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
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
          new Response(JSON.stringify(SAMPLE_SITES), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (url.endsWith('/api/analytics/entry-exit')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              siteId: 'site-uuid-2',
              fromUtc: 0,
              toUtc: 0,
              pageSize: 10,
              pageNumber: 1,
              totalRecords: 0,
              totalPages: 0,
              records: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.includes('/api/analytics/')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              siteId: 'site-uuid-1',
              fromUtc: 0,
              toUtc: 0,
              footfall: 0,
              avgDwellMinutes: 0,
              dwellRecords: 0,
              timezone: 'Asia/Dubai',
              buckets: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    renderShellApp(['/overview']);
    await signIn();

    // Default site (first item) is selected and displayed
    await waitFor(() => {
      expect(screen.getByText(/alpha venue · timezone: asia\/dubai/i)).toBeInTheDocument();
    });

    // Switch site via TopBar selector
    fireEvent.click(screen.getByRole('button', { name: /select site/i }));
    fireEvent.click(screen.getByRole('option', { name: /beta terminal/i }));

    await waitFor(() => {
      expect(screen.getByText(/beta terminal · timezone: asia\/tokyo/i)).toBeInTheDocument();
    });

    // Navigate to Crowd Entries and verify selected site persists
    fireEvent.click(screen.getByRole('link', { name: /crowd entries/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /crowd entries/i })).toBeInTheDocument();
      expect(screen.getByText(/beta terminal · timezone: asia\/tokyo/i)).toBeInTheDocument();
    });
  });

  it('shows error state and retries when GET /api/sites fails', async () => {
    const jwt = createTestJwt();
    let sitesAttempts = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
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
        sitesAttempts += 1;
        if (sitesAttempts === 1) {
          return Promise.resolve(
            new Response(JSON.stringify({ message: 'Service unavailable' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify(SAMPLE_SITES), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (url.endsWith('/api/analytics/')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              siteId: 'site-uuid-1',
              fromUtc: 0,
              toUtc: 0,
              footfall: 0,
              avgDwellMinutes: 0,
              dwellRecords: 0,
              timezone: 'Asia/Dubai',
              buckets: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    renderShellApp(['/overview']);
    await signIn();

    await waitFor(() => {
      expect(screen.getByText(/failed to load sites/i)).toBeInTheDocument();
    });

    const retryButtons = screen.getAllByRole('button', { name: /retry/i });
    fireEvent.click(retryButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/alpha venue · timezone: asia\/dubai/i)).toBeInTheDocument();
    });
  });
});
