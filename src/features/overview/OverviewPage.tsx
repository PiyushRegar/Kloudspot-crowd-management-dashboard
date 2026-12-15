import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import { SiteDateSelector } from '@/components/common/SiteDateSelector';
import { DemographicsSection } from '@/features/overview/DemographicsSection';
import { OccupancyKpiCards } from '@/features/overview/OccupancyKpiCards';
import { OverallOccupancyChart } from '@/features/overview/OverallOccupancyChart';
import { useOverviewAnalytics } from '@/features/overview/useOverviewAnalytics';
import { useSite } from '@/features/sites/SiteContext';
import { useSocket } from '@/features/socket/SocketContext';
import { getCurrentMinuteEpochMs } from '@/lib/date';

export function OverviewPage() {
  const {
    selectedSite,
    isLoading: isSiteLoading,
    isError: isSiteError,
    error: siteError,
    refetch: refetchSites,
  } = useSite();
  const { status: socketStatus, liveOccupancy } = useSocket();

  const [selectedDateKey, setSelectedDateKey] = useState<string | undefined>(undefined);
  const [anchorNowMs, setAnchorNowMs] = useState<number>(getCurrentMinuteEpochMs);
  const prevSiteIdRef = useRef<string | null>(null);

  // Reset custom date only when switching from one loaded site to another.
  useEffect(() => {
    const nextSiteId = selectedSite?.siteId ?? null;
    if (prevSiteIdRef.current && nextSiteId && prevSiteIdRef.current !== nextSiteId) {
      setSelectedDateKey(undefined);
    }
    if (nextSiteId) {
      prevSiteIdRef.current = nextSiteId;
    }
  }, [selectedSite?.siteId]);

  const {
    rangePair,
    timeZone,
    footfallTodayQuery,
    footfallYesterdayQuery,
    dwellTodayQuery,
    dwellYesterdayQuery,
    occupancyQuery,
    demographicsQuery,
  } = useOverviewAnalytics(selectedSite, selectedDateKey, anchorNowMs);

  function handleRefreshAll() {
    setAnchorNowMs(getCurrentMinuteEpochMs());
    void footfallTodayQuery.refetch();
    void footfallYesterdayQuery.refetch();
    void dwellTodayQuery.refetch();
    void dwellYesterdayQuery.refetch();
    void occupancyQuery.refetch();
    void demographicsQuery.refetch();
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Overview</h1>
          {selectedSite && (
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedSite.name} &middot; Timezone: {selectedSite.timezone}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={!selectedSite}
            aria-label="Refresh analytics"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>

          <SiteDateSelector
            timeZone={timeZone}
            selectedDateKey={selectedDateKey}
            activeDateKey={rangePair.dateKey}
            isToday={rangePair.isToday}
            anchorNowMs={anchorNowMs}
            disabled={!selectedSite}
            onSelectToday={() => {
              setSelectedDateKey(undefined);
              setAnchorNowMs(getCurrentMinuteEpochMs());
            }}
            onSelectDateKey={(dateKey) => setSelectedDateKey(dateKey)}
          />
        </div>
      </div>

      {isSiteLoading && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <SkeletonBlock className="h-32 lg:col-span-8" />
            <SkeletonBlock className="h-32 lg:col-span-4" />
          </div>
          <SkeletonBlock className="h-[320px] w-full" />
        </div>
      )}

      {isSiteError && (
        <InlineError
          message={siteError?.message ?? 'Unable to load sites.'}
          onRetry={refetchSites}
        />
      )}

      {!isSiteLoading && !isSiteError && !selectedSite && (
        <Card className="p-6 text-sm text-slate-500">
          No sites are available for this account.
        </Card>
      )}

      {!isSiteLoading && !isSiteError && selectedSite && (
        <>
          <section aria-labelledby="occupancy-heading" className="space-y-4">
            <h2 id="occupancy-heading" className="text-base font-semibold text-slate-800">
              Occupancy
            </h2>

            <OccupancyKpiCards
              isTodaySelected={rangePair.isToday}
              timeZone={timeZone}
              socketStatus={socketStatus}
              liveOccupancy={liveOccupancy}
              footfallToday={footfallTodayQuery.data?.footfall}
              footfallYesterday={footfallYesterdayQuery.data?.footfall}
              isFootfallLoading={footfallTodayQuery.isLoading}
              isFootfallYesterdayLoading={footfallYesterdayQuery.isLoading}
              isFootfallError={footfallTodayQuery.isError}
              isFootfallYesterdayError={footfallYesterdayQuery.isError}
              footfallErrorMessage={footfallTodayQuery.error?.message}
              onRetryFootfall={() => void footfallTodayQuery.refetch()}
              avgDwellMinutes={dwellTodayQuery.data?.avgDwellMinutes}
              dwellYesterdayMinutes={dwellYesterdayQuery.data?.avgDwellMinutes}
              isDwellLoading={dwellTodayQuery.isLoading}
              isDwellYesterdayLoading={dwellYesterdayQuery.isLoading}
              isDwellError={dwellTodayQuery.isError}
              isDwellYesterdayError={dwellYesterdayQuery.isError}
              dwellErrorMessage={dwellTodayQuery.error?.message}
              onRetryDwell={() => void dwellTodayQuery.refetch()}
            />

            <OverallOccupancyChart
              buckets={occupancyQuery.data?.buckets}
              timeZone={timeZone}
              isTodaySelected={rangePair.isToday}
              isLoading={occupancyQuery.isLoading}
              isError={occupancyQuery.isError}
              errorMessage={occupancyQuery.error?.message}
              onRetry={() => void occupancyQuery.refetch()}
            />
          </section>

          <section aria-labelledby="demographics-heading" className="space-y-4">
            <h2 id="demographics-heading" className="text-base font-semibold text-slate-800">
              Demographics
            </h2>

            <DemographicsSection
              buckets={demographicsQuery.data?.buckets}
              timeZone={timeZone}
              isLoading={demographicsQuery.isLoading}
              isError={demographicsQuery.isError}
              errorMessage={demographicsQuery.error?.message}
              onRetry={() => void demographicsQuery.refetch()}
            />
          </section>
        </>
      )}
    </div>
  );
}
