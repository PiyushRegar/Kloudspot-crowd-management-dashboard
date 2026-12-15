import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/card';
import { EmptyState, InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import { formatSiteHourLabel } from '@/lib/date';
import type { OccupancyBucket } from '@/types/analytics';

interface OverallOccupancyChartProps {
  buckets: OccupancyBucket[] | undefined;
  timeZone: string;
  isTodaySelected?: boolean;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

export function OverallOccupancyChart({
  buckets,
  timeZone,
  isTodaySelected = false,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: OverallOccupancyChartProps) {
  const chartData = useMemo(
    () =>
      (buckets ?? []).map((b) => ({
        utc: b.utc,
        timeLabel: formatSiteHourLabel(b.utc, timeZone),
        local: b.local,
        avg: Number(b.avg.toFixed(1)),
      })),
    [buckets, timeZone]
  );

  const hasNonEmptyData = chartData.length > 0;
  const liveReferenceLabel =
    isTodaySelected && hasNonEmptyData ? chartData[chartData.length - 1]?.timeLabel : undefined;

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-800">Overall Occupancy</h3>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4d9494]" />
          <span>Occupancy (Hourly Avg)</span>
        </div>
      </div>

      {isLoading ? (
        <SkeletonBlock className="h-[280px] w-full" />
      ) : isError ? (
        <InlineError
          message={errorMessage ?? 'Failed to load occupancy timeline.'}
          onRetry={onRetry}
        />
      ) : !hasNonEmptyData ? (
        <EmptyState
          title="No occupancy buckets returned"
          description="There are no recorded occupancy buckets for the selected site and date range."
        />
      ) : (
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 28, right: 24, left: 0, bottom: 16 }}>
              <defs>
                <linearGradient id="occupancyAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4d9494" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#4d9494" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="timeLabel"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                minTickGap={20}
                label={{
                  value: 'Time',
                  position: 'insideBottom',
                  offset: -10,
                  style: { fontSize: 11, fill: '#64748b' },
                }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={44}
                label={{
                  value: 'Count',
                  angle: -90,
                  position: 'insideLeft',
                  style: { fontSize: 11, fill: '#64748b', textAnchor: 'middle' },
                }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
                formatter={(value: unknown) => [Number(value ?? 0).toFixed(1), 'Avg Occupancy']}
                labelFormatter={(label) => `Time (${timeZone}): ${String(label)}`}
              />
              <Area
                type="monotone"
                dataKey="avg"
                stroke="#4d9494"
                strokeWidth={2}
                fill="url(#occupancyAreaGradient)"
                isAnimationActive={false}
              />
              {liveReferenceLabel && (
                <ReferenceLine
                  x={liveReferenceLabel}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{
                    value: 'LIVE',
                    position: 'top',
                    fill: '#dc2626',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
