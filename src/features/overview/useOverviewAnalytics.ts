import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { buildAnalyticsRangePair } from '@/lib/date';
import {
  getDemographics,
  getDwell,
  getFootfall,
  getOccupancy,
} from '@/services/analyticsService';
import type { Site } from '@/types/site';

/**
 * Fetch and cache all Overview dashboard analytics for the active site and date.
 * Queries both the active date range and the equivalent previous-day range for
 * footfall and dwell comparison indicators.
 */
export function useOverviewAnalytics(
  site: Site | null,
  selectedDateKey: string | undefined,
  anchorNowMs: number
) {
  const siteId = site?.siteId ?? null;
  const timeZone = site?.timezone ?? 'UTC';

  const rangePair = useMemo(
    () => buildAnalyticsRangePair(timeZone, selectedDateKey, anchorNowMs),
    [timeZone, selectedDateKey, anchorNowMs]
  );

  const enabled = Boolean(siteId);
  const { todayRange, yesterdayRange } = rangePair;

  const footfallTodayQuery = useQuery({
    queryKey: ['analytics', 'footfall', siteId, todayRange.fromUtc, todayRange.toUtc],
    queryFn: () =>
      getFootfall({
        siteId: siteId!,
        fromUtc: todayRange.fromUtc,
        toUtc: todayRange.toUtc,
      }),
    enabled,
    staleTime: 60_000,
  });

  const footfallYesterdayQuery = useQuery({
    queryKey: ['analytics', 'footfall', siteId, yesterdayRange.fromUtc, yesterdayRange.toUtc],
    queryFn: () =>
      getFootfall({
        siteId: siteId!,
        fromUtc: yesterdayRange.fromUtc,
        toUtc: yesterdayRange.toUtc,
      }),
    enabled,
    staleTime: 5 * 60_000,
  });

  const dwellTodayQuery = useQuery({
    queryKey: ['analytics', 'dwell', siteId, todayRange.fromUtc, todayRange.toUtc],
    queryFn: () =>
      getDwell({
        siteId: siteId!,
        fromUtc: todayRange.fromUtc,
        toUtc: todayRange.toUtc,
      }),
    enabled,
    staleTime: 60_000,
  });

  const dwellYesterdayQuery = useQuery({
    queryKey: ['analytics', 'dwell', siteId, yesterdayRange.fromUtc, yesterdayRange.toUtc],
    queryFn: () =>
      getDwell({
        siteId: siteId!,
        fromUtc: yesterdayRange.fromUtc,
        toUtc: yesterdayRange.toUtc,
      }),
    enabled,
    staleTime: 5 * 60_000,
  });

  const occupancyQuery = useQuery({
    queryKey: ['analytics', 'occupancy', siteId, todayRange.fromUtc, todayRange.toUtc],
    queryFn: () =>
      getOccupancy({
        siteId: siteId!,
        fromUtc: todayRange.fromUtc,
        toUtc: todayRange.toUtc,
      }),
    enabled,
    staleTime: 60_000,
  });

  const demographicsQuery = useQuery({
    queryKey: ['analytics', 'demographics', siteId, todayRange.fromUtc, todayRange.toUtc],
    queryFn: () =>
      getDemographics({
        siteId: siteId!,
        fromUtc: todayRange.fromUtc,
        toUtc: todayRange.toUtc,
      }),
    enabled,
    staleTime: 60_000,
  });

  return {
    rangePair,
    timeZone,
    footfallTodayQuery,
    footfallYesterdayQuery,
    dwellTodayQuery,
    dwellYesterdayQuery,
    occupancyQuery,
    demographicsQuery,
  };
}
