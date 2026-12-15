import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { buildAnalyticsRangePair } from '@/lib/date';
import { getEntryExit } from '@/services/analyticsService';
import type { Site } from '@/types/site';

/**
 * Fetch and cache paginated entry-exit records for the active site and date.
 * Keeps previous page data visible during page transitions to prevent flashing an empty table.
 */
export function useEntryExit(
  site: Site | null,
  selectedDateKey: string | undefined,
  anchorNowMs: number,
  pageNumber: number,
  pageSize: number
) {
  const siteId = site?.siteId ?? null;
  const timeZone = site?.timezone ?? 'UTC';

  const rangePair = useMemo(
    () => buildAnalyticsRangePair(timeZone, selectedDateKey, anchorNowMs),
    [timeZone, selectedDateKey, anchorNowMs]
  );

  const { todayRange } = rangePair;

  const query = useQuery({
    queryKey: [
      'analytics',
      'entry-exit',
      siteId,
      todayRange.fromUtc,
      todayRange.toUtc,
      pageNumber,
      pageSize,
    ],
    queryFn: () =>
      getEntryExit({
        siteId: siteId!,
        fromUtc: todayRange.fromUtc,
        toUtc: todayRange.toUtc,
        pageNumber,
        pageSize,
      }),
    enabled: Boolean(siteId),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  return {
    rangePair,
    timeZone,
    query,
  };
}
