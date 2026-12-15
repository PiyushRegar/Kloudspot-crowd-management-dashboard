import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import { SiteDateSelector } from '@/components/common/SiteDateSelector';
import { EntriesTable } from '@/features/entries/EntriesTable';
import { PaginationControls } from '@/features/entries/PaginationControls';
import { useEntryExit } from '@/features/entries/useEntryExit';
import { useSite } from '@/features/sites/SiteContext';
import { getCurrentMinuteEpochMs } from '@/lib/date';

const DEFAULT_PAGE_SIZE = 10;

export function CrowdEntriesPage() {
  const {
    selectedSite,
    isLoading: isSiteLoading,
    isError: isSiteError,
    error: siteError,
    refetch: refetchSites,
  } = useSite();

  const activeSiteId = selectedSite?.siteId ?? null;

  const [dateState, setDateState] = useState<{
    siteId: string | null;
    dateKey: string | undefined;
  }>({ siteId: activeSiteId, dateKey: undefined });

  const selectedDateKey =
    dateState.siteId === activeSiteId ? dateState.dateKey : undefined;

  const [anchorNowMs, setAnchorNowMs] = useState<number>(getCurrentMinuteEpochMs);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);

  const scopeKey = `${activeSiteId ?? ''}:${selectedDateKey ?? 'today'}:${pageSize}`;
  const [pageState, setPageState] = useState<{ scopeKey: string; page: number }>({
    scopeKey,
    page: 1,
  });
  const pageNumber = pageState.scopeKey === scopeKey ? pageState.page : 1;

  const { rangePair, timeZone, query } = useEntryExit(
    selectedSite,
    selectedDateKey,
    anchorNowMs,
    pageNumber,
    pageSize
  );

  function handleSelectToday() {
    setDateState({ siteId: activeSiteId, dateKey: undefined });
    setAnchorNowMs(getCurrentMinuteEpochMs());
    setPageState({ scopeKey: `${activeSiteId ?? ''}:today:${pageSize}`, page: 1 });
  }

  function handleSelectDateKey(dateKey: string) {
    setDateState({ siteId: activeSiteId, dateKey });
    setPageState({ scopeKey: `${activeSiteId ?? ''}:${dateKey}:${pageSize}`, page: 1 });
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPageState({
      scopeKey: `${activeSiteId ?? ''}:${selectedDateKey ?? 'today'}:${nextSize}`,
      page: 1,
    });
  }

  const data = query.data;
  const records = data?.records ?? [];
  const isInitialLoading = query.isLoading && !data;
  const isPaginating = query.isFetching && Boolean(data);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Crowd Entries</h1>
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
            onClick={() => {
              setAnchorNowMs(getCurrentMinuteEpochMs());
              void query.refetch();
            }}
            disabled={!selectedSite}
            aria-label="Refresh crowd entries"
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
            onSelectToday={handleSelectToday}
            onSelectDateKey={handleSelectDateKey}
          />
        </div>
      </div>

      {isSiteLoading && (
        <Card className="p-4 space-y-3">
          <SkeletonBlock className="h-10 w-full" />
          <SkeletonBlock className="h-12 w-full" />
          <SkeletonBlock className="h-12 w-full" />
        </Card>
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
        <div className="space-y-4">
          <EntriesTable
            records={records}
            timeZone={timeZone}
            isInitialLoading={isInitialLoading}
            isPaginating={isPaginating}
            isError={query.isError}
            errorMessage={query.error?.message}
            onRetry={() => void query.refetch()}
          />

          {data && (
            <PaginationControls
              pageNumber={data.pageNumber}
              totalPages={data.totalPages}
              totalRecords={data.totalRecords}
              pageSize={data.pageSize}
              disabled={isPaginating}
              onPageChange={(nextPage) => setPageState({ scopeKey, page: nextPage })}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </div>
      )}
    </div>
  );
}
