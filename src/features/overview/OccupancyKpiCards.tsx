import { Radio, TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import {
  computePercentChange,
  formatDwellMinutes,
  formatSiteClockTime,
} from '@/lib/date';
import { cn } from '@/lib/utils';
import type { LiveOccupancyEvent, SocketConnectionStatus } from '@/types/socket';

interface ComparisonTrendProps {
  todayValue: number | undefined;
  yesterdayValue: number | undefined;
  isYesterdayLoading: boolean;
  isYesterdayError: boolean;
}

function ComparisonTrend({
  todayValue,
  yesterdayValue,
  isYesterdayLoading,
  isYesterdayError,
}: ComparisonTrendProps) {
  if (isYesterdayLoading) {
    return <SkeletonBlock className="mt-2 h-4 w-36" />;
  }
  if (isYesterdayError) {
    return <p className="mt-2 text-xs text-slate-400">Yesterday comparison unavailable</p>;
  }
  if (todayValue === undefined || yesterdayValue === undefined) {
    return null;
  }

  const pct = computePercentChange(todayValue, yesterdayValue);
  if (pct === null) {
    return <p className="mt-2 text-xs text-slate-400">No yesterday baseline</p>;
  }

  const absFormatted = Math.abs(pct).toFixed(1).replace(/\.0$/, '');
  const isPositive = pct >= 0;

  return (
    <div className="mt-2 flex items-center gap-1.5 text-xs">
      {isPositive ? (
        <TrendingUp className="h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <TrendingDown className="h-4 w-4 shrink-0 text-red-500" />
      )}
      <span className="font-medium text-slate-700">
        {absFormatted}% {isPositive ? 'More than yesterday' : 'Less than yesterday'}
      </span>
    </div>
  );
}

interface LiveStatusDisplay {
  badgeLabel: string;
  badgeClass: string;
  caption: string;
}

function getLiveStatusDisplay(
  socketStatus: SocketConnectionStatus,
  liveOccupancy: LiveOccupancyEvent | null,
  timeZone: string
): LiveStatusDisplay {
  if (liveOccupancy !== null && socketStatus === 'connected') {
    return {
      badgeLabel: 'LIVE',
      badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      caption: `Updated ${formatSiteClockTime(liveOccupancy.ts, timeZone)}`,
    };
  }
  if (socketStatus === 'connecting') {
    return {
      badgeLabel: 'Connecting',
      badgeClass: 'bg-slate-100 text-slate-600',
      caption: 'Connecting to live occupancy stream...',
    };
  }
  if (socketStatus === 'reconnecting') {
    return {
      badgeLabel: 'Reconnecting',
      badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
      caption: 'Connection lost. Reconnecting to live stream...',
    };
  }
  if (socketStatus === 'error' || socketStatus === 'disconnected') {
    return {
      badgeLabel: 'Disconnected',
      badgeClass: 'bg-red-50 text-red-700 border border-red-200',
      caption: 'Live occupancy stream is currently unavailable.',
    };
  }
  return {
    badgeLabel: 'LIVE · Waiting',
    badgeClass: 'bg-teal-50 text-[#00897b] border border-teal-200',
    caption: 'Connected. Awaiting next occupancy event for this site.',
  };
}

interface OccupancyKpiCardsProps {
  isTodaySelected: boolean;
  timeZone: string;
  socketStatus: SocketConnectionStatus;
  liveOccupancy: LiveOccupancyEvent | null;
  footfallToday: number | undefined;
  footfallYesterday: number | undefined;
  isFootfallLoading: boolean;
  isFootfallYesterdayLoading: boolean;
  isFootfallError: boolean;
  isFootfallYesterdayError: boolean;
  footfallErrorMessage?: string;
  onRetryFootfall: () => void;
  avgDwellMinutes: number | undefined;
  dwellYesterdayMinutes: number | undefined;
  isDwellLoading: boolean;
  isDwellYesterdayLoading: boolean;
  isDwellError: boolean;
  isDwellYesterdayError: boolean;
  dwellErrorMessage?: string;
  onRetryDwell: () => void;
}

export function OccupancyKpiCards({
  isTodaySelected,
  timeZone,
  socketStatus,
  liveOccupancy,
  footfallToday,
  footfallYesterday,
  isFootfallLoading,
  isFootfallYesterdayLoading,
  isFootfallError,
  isFootfallYesterdayError,
  footfallErrorMessage,
  onRetryFootfall,
  avgDwellMinutes,
  dwellYesterdayMinutes,
  isDwellLoading,
  isDwellYesterdayLoading,
  isDwellError,
  isDwellYesterdayError,
  dwellErrorMessage,
  onRetryDwell,
}: OccupancyKpiCardsProps) {
  const liveDisplay = getLiveStatusDisplay(socketStatus, liveOccupancy, timeZone);
  const showLiveCount = liveOccupancy !== null && socketStatus === 'connected';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Shared wide card matching Figma: Live Occupancy + Today's Footfall */}
      <Card className="grid grid-cols-1 divide-y divide-slate-200 p-0 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:col-span-8">
        {/* Live Occupancy */}
        <div className="flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-600">Live Occupancy</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
                liveDisplay.badgeClass
              )}
            >
              <Radio className="h-3 w-3" />
              {liveDisplay.badgeLabel}
            </span>
          </div>
          <div
            className={cn(
              'mt-3 text-3xl font-bold tracking-tight tabular-nums',
              showLiveCount ? 'text-slate-900' : 'text-slate-400'
            )}
          >
            {showLiveCount ? liveOccupancy.siteOccupancy.toLocaleString() : '--'}
          </div>
          <p className="mt-2 text-xs text-slate-500">{liveDisplay.caption}</p>
        </div>

        {/* Today's Footfall */}
        <div className="flex flex-col justify-between p-5">
          <span className="text-sm font-medium text-slate-600">
            {isTodaySelected ? "Today's Footfall" : 'Total Footfall'}
          </span>

          {isFootfallLoading ? (
            <div className="mt-3 space-y-2">
              <SkeletonBlock className="h-9 w-28" />
              <SkeletonBlock className="h-4 w-36" />
            </div>
          ) : isFootfallError ? (
            <InlineError
              className="mt-3"
              message={footfallErrorMessage ?? 'Failed to load footfall.'}
              onRetry={onRetryFootfall}
            />
          ) : (
            <>
              <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {(footfallToday ?? 0).toLocaleString()}
              </div>
              <ComparisonTrend
                todayValue={footfallToday}
                yesterdayValue={footfallYesterday}
                isYesterdayLoading={isFootfallYesterdayLoading}
                isYesterdayError={isFootfallYesterdayError}
              />
            </>
          )}
        </div>
      </Card>

      {/* Right card: Avg Dwell Time */}
      <Card className="flex flex-col justify-between p-5 lg:col-span-4">
        <span className="text-sm font-medium text-slate-600">Avg Dwell Time</span>

        {isDwellLoading ? (
          <div className="mt-3 space-y-2">
            <SkeletonBlock className="h-9 w-36" />
            <SkeletonBlock className="h-4 w-36" />
          </div>
        ) : isDwellError ? (
          <InlineError
            className="mt-3"
            message={dwellErrorMessage ?? 'Failed to load dwell time.'}
            onRetry={onRetryDwell}
          />
        ) : (
          <>
            <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatDwellMinutes(avgDwellMinutes ?? 0)}
            </div>
            <ComparisonTrend
              todayValue={avgDwellMinutes}
              yesterdayValue={dwellYesterdayMinutes}
              isYesterdayLoading={isDwellYesterdayLoading}
              isYesterdayError={isDwellYesterdayError}
            />
          </>
        )}
      </Card>
    </div>
  );
}
