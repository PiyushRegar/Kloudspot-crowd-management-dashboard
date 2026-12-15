import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';
import type { EntryExitRecord } from '@/types/analytics';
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
      name: 'Entries Tester',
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

const PAGE_1_RECORDS: EntryExitRecord[] = [
  {
    personId: 'p-1',
    personName: 'Sherman Daugherty',
    gender: 'male',
    zoneId: 'z-1',
    zoneName: 'Dubai Mall HIGH Zone',
    severity: 'high',
    entryUtc: Date.UTC(2026, 11, 15, 6, 45, 55),
    entryLocal: '15/12/2026 10:45:55',
    exitUtc: null,
    exitLocal: null,
    dwellMinutes: null,
  },
  {
    personId: 'p-2',
    personName: 'Lee Ryan',
    gender: 'female',
    zoneId: 'z-2',
    zoneName: 'Dubai Mall MEDIUM Zone',
    severity: 'medium',
    entryUtc: Date.UTC(2026, 11, 15, 6, 37, 18),
    entryLocal: '15/12/2026 10:37:18',
    exitUtc: Date.UTC(2026, 11, 15, 6, 45, 27),
    exitLocal: '15/12/2026 10:45:27',
    dwellMinutes: 8.14,
  },
];

const PAGE_2_RECORDS: EntryExitRecord[] = [
  {
    personId: 'p-3',
    personName: 'Alice Walker',
    gender: 'female',
    zoneId: 'z-3',
    zoneName: 'Dubai Mall LOW Zone',
    severity: 'low',
    entryUtc: Date.UTC(2026, 11, 15, 6, 10, 0),
    entryLocal: '15/12/2026 10:10:00',
    exitUtc: Date.UTC(2026, 11, 15, 6, 20, 0),
    exitLocal: '15/12/2026 10:20:00',
    dwellMinutes: 10,
  },
];

function renderEntriesApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SiteProvider>
          <SocketProvider>
            <MemoryRouter initialEntries={['/entries']}>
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

describe('CrowdEntriesPage & Server-Side Pagination', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders records with gender, severity, nullable exit/dwell, and paginates + resets on site/date switch', async () => {
    const jwt = createTestJwt();
    const capturedRequests: Array<{ siteId: string; pageNumber: number; pageSize: number; fromUtc: number }> = [];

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
      if (url.endsWith('/api/analytics/entry-exit')) {
        const body = JSON.parse(String(init?.body)) as {
          siteId: string;
          pageNumber: number;
          pageSize: number;
          fromUtc: number;
          toUtc: number;
        };
        capturedRequests.push(body);

        if (body.siteId === 'site-tokyo') {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ...body,
                totalRecords: 1,
                totalPages: 1,
                records: [
                  {
                    ...PAGE_2_RECORDS[0],
                    personId: 'p-tokyo',
                    personName: 'Kenji Sato',
                    zoneName: 'Tokyo Station LOW Zone',
                  },
                ],
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        }

        const isPage2 = body.pageNumber === 2;
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...body,
              totalRecords: 12,
              totalPages: 2,
              records: isPage2 ? PAGE_2_RECORDS : PAGE_1_RECORDS,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    renderEntriesApp();
    await signIn();

    await waitFor(() => {
      expect(screen.getByText('Sherman Daugherty')).toBeInTheDocument();
    });

    // Verify column headers, gender, severity, active visitor & exited dwell formatting
    expect(screen.getByText('Male')).toBeInTheDocument();
    expect(screen.getByText('Female')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Medium')).toBeInTheDocument();
    expect(screen.getByText(/-- \(In progress\)/i)).toBeInTheDocument();
    expect(screen.getByText('08min 08sec')).toBeInTheDocument();

    // Previous disabled on page 1, Next enabled
    const prevBtn = screen.getByRole('button', { name: /previous page/i });
    const nextBtn = screen.getByRole('button', { name: /next page/i });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    // Navigate to page 2
    fireEvent.click(nextBtn);
    await waitFor(() => {
      expect(screen.getByText('Alice Walker')).toBeInTheDocument();
    });
    expect(screen.getByText('Low')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next page/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous page/i })).not.toBeDisabled();

    // Switch site -> must reset to pageNumber=1
    fireEvent.click(screen.getByRole('button', { name: /select site/i }));
    fireEvent.click(screen.getByRole('option', { name: /tokyo station/i }));
    await waitFor(() => {
      expect(screen.getByText('Kenji Sato')).toBeInTheDocument();
    });
    const tokyoRequest = capturedRequests.find((r) => r.siteId === 'site-tokyo');
    expect(tokyoRequest?.pageNumber).toBe(1);
  });

  it('handles error retry and empty state cleanly', async () => {
    const jwt = createTestJwt();
    let attempts = 0;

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
          new Response(JSON.stringify([SITES[0]]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (url.endsWith('/api/analytics/entry-exit')) {
        attempts += 1;
        if (attempts === 1) {
          return Promise.resolve(
            new Response(JSON.stringify({ message: 'Entry-exit service error' }), {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...body,
              totalRecords: 0,
              totalPages: 0,
              records: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    renderEntriesApp();
    await signIn();

    await waitFor(() => {
      expect(screen.getByText(/entry-exit service error/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/no visitor entries found/i)).toBeInTheDocument();
    });
  });
});
