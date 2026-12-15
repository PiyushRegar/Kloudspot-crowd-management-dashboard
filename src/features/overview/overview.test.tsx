import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';
import {
  buildAnalyticsRangePair,
  computePercentChange,
  formatDwellMinutes,
  formatSiteHourLabel,
  zonedDateTimeToUtcMs,
} from '@/lib/date';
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
      name: 'Analytics Tester',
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

function renderOverviewApp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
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
}

describe('Timezone and analytics helpers', () => {
  it('computes exact UTC boundaries for an IANA timezone without browser-local dependence', () => {
    // 2026-12-15 00:00:00 in Asia/Dubai (UTC+4) == 2026-12-14 20:00:00 UTC
    const dubaiMidnight = zonedDateTimeToUtcMs(
      { year: 2026, month: 12, day: 15 },
      0,
      0,
      0,
      0,
      'Asia/Dubai'
    );
    expect(dubaiMidnight).toBe(Date.UTC(2026, 11, 14, 20, 0, 0, 0));

    const pair = buildAnalyticsRangePair('Asia/Dubai', '2026-12-15', Date.UTC(2026, 11, 15, 10, 0, 0));
    expect(pair.isToday).toBe(true);
    expect(pair.todayRange.fromUtc).toBe(Date.UTC(2026, 11, 14, 20, 0, 0, 0));
    expect(pair.yesterdayRange.fromUtc).toBe(Date.UTC(2026, 11, 13, 20, 0, 0, 0));
    expect(pair.yesterdayRange.toUtc - pair.yesterdayRange.fromUtc).toBe(
      pair.todayRange.toUtc - pair.todayRange.fromUtc
    );
  });

  it('formats site hour labels, dwell minutes, and safe percentage changes', () => {
    const utcMs = Date.UTC(2026, 11, 15, 10, 0, 0); // 14:00 in Dubai (UTC+4)
    expect(formatSiteHourLabel(utcMs, 'Asia/Dubai')).toBe('14:00');
    expect(formatDwellMinutes(20.62)).toBe('20min 37sec');
    expect(formatDwellMinutes(0)).toBe('00min 00sec');
    expect(computePercentChange(1100, 1000)).toBeCloseTo(10);
    expect(computePercentChange(900, 1000)).toBeCloseTo(-10);
    expect(computePercentChange(500, 0)).toBeNull();
  });
});

describe('OverviewPage analytics integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders KPI cards, yesterday comparisons, pending live occupancy, and refetches on site switch', async () => {
    const jwt = createTestJwt();
    const footfallCalls: Array<{ siteId: string; fromUtc: number; toUtc: number }> = [];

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
      const body = init?.body ? (JSON.parse(String(init.body)) as { siteId: string; fromUtc: number; toUtc: number }) : null;
      if (url.endsWith('/api/analytics/footfall') && body) {
        footfallCalls.push(body);
        const isFirstCallForSite =
          footfallCalls.filter((c) => c.siteId === body.siteId).length === 1;
        // First request is today, second is yesterday
        const footfall =
          body.siteId === 'site-dubai'
            ? isFirstCallForSite
              ? 1200
              : 1000
            : isFirstCallForSite
              ? 500
              : 0;
        return Promise.resolve(
          new Response(JSON.stringify({ ...body, footfall }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (url.endsWith('/api/analytics/dwell') && body) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...body,
              avgDwellMinutes: 20.62,
              dwellRecords: 100,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.endsWith('/api/analytics/occupancy') && body) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...body,
              timezone: 'Asia/Dubai',
              buckets: [
                { utc: Date.UTC(2026, 11, 15, 9, 0, 0), local: '15/12/2026 13:00:00', avg: 106.6 },
                { utc: Date.UTC(2026, 11, 15, 10, 0, 0), local: '15/12/2026 14:00:00', avg: 118.6 },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.endsWith('/api/analytics/demographics') && body) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ...body,
              timezone: 'Asia/Dubai',
              buckets: [
                {
                  utc: Date.UTC(2026, 11, 15, 9, 0, 0),
                  local: '15/12/2026 13:00:00',
                  male: 60,
                  female: 40,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    renderOverviewApp();
    fireEvent.change(screen.getByLabelText(/log in/i), {
      target: { value: 'operator@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));

    await waitFor(() => {
      expect(screen.getByText('1,200')).toBeInTheDocument();
    });

    expect(screen.getByText('Connecting')).toBeInTheDocument();
    expect(screen.getByText('20% More than yesterday')).toBeInTheDocument();
    expect(screen.getByText('20min 37sec')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();

    // Switch site to Tokyo Station -> should refetch with site-tokyo and safely handle yesterday=0
    fireEvent.click(screen.getByRole('button', { name: /select site/i }));
    fireEvent.click(screen.getByRole('option', { name: /tokyo station/i }));

    await waitFor(() => {
      expect(screen.getByText('500')).toBeInTheDocument();
    });
    expect(screen.getByText(/no yesterday baseline/i)).toBeInTheDocument();
    expect(footfallCalls.some((c) => c.siteId === 'site-tokyo')).toBe(true);
  });

  it('shows empty and error retry states for analytics', async () => {
    const jwt = createTestJwt();
    let occCalls = 0;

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
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      if (url.endsWith('/api/analytics/occupancy')) {
        occCalls += 1;
        if (occCalls === 1) {
          return Promise.resolve(
            new Response(JSON.stringify({ message: 'Occupancy query failed' }), {
              status: 500,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({ ...body, timezone: 'Asia/Dubai', buckets: [] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ...body,
            footfall: 0,
            avgDwellMinutes: 0,
            dwellRecords: 0,
            timezone: 'Asia/Dubai',
            buckets: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    });

    renderOverviewApp();
    fireEvent.change(screen.getByLabelText(/log in/i), {
      target: { value: 'operator@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'secret1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^login$/i }));

    await waitFor(() => {
      expect(screen.getByText(/occupancy query failed/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/no occupancy buckets returned/i)).toBeInTheDocument();
    });
  });
});
