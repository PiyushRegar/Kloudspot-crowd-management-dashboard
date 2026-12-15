import { useMemo } from 'react';
import { User } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/card';
import { EmptyState, InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import { formatSiteHourLabel } from '@/lib/date';
import type { DemographicsBucket } from '@/types/analytics';

interface DemographicsSectionProps {
  buckets: DemographicsBucket[] | undefined;
  timeZone: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

const MALE_COLOR = '#7ba9a9';
const FEMALE_COLOR = '#b2d8d8';

export function DemographicsSection({
  buckets,
  timeZone,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: DemographicsSectionProps) {
  const { chartData, malePct, femalePct, hasDistribution } = useMemo(() => {
    const list = buckets ?? [];
    let totalMale = 0;
    let totalFemale = 0;

    const series = list.map((b) => {
      totalMale += b.male;
      totalFemale += b.female;
      return {
        utc: b.utc,
        timeLabel: formatSiteHourLabel(b.utc, timeZone),
        male: Number(b.male.toFixed(1)),
        female: Number(b.female.toFixed(1)),
      };
    });

    const grandTotal = totalMale + totalFemale;
    if (grandTotal <= 0) {
      return {
        chartData: series,
        malePct: 0,
        femalePct: 0,
        hasDistribution: false,
      };
    }

    const maleRounded = Math.round((totalMale / grandTotal) * 100);
    const femaleRounded = 100 - maleRounded;

    return {
      chartData: series,
      malePct: maleRounded,
      femalePct: femaleRounded,
      hasDistribution: true,
    };
  }, [buckets, timeZone]);

  const donutData = useMemo(
    () => [
      { name: 'Males', value: malePct, color: MALE_COLOR },
      { name: 'Females', value: femalePct, color: FEMALE_COLOR },
    ],
    [malePct, femalePct]
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 1/3 Card: Chart of Demographics (Donut) */}
      <Card className="flex flex-col justify-between p-5 lg:col-span-4">
        <h3 className="text-base font-semibold text-slate-800">Chart of Demographics</h3>

        {isLoading ? (
          <div className="mt-4 flex flex-col items-center gap-4">
            <SkeletonBlock className="h-44 w-44 rounded-full" />
            <SkeletonBlock className="h-4 w-36" />
          </div>
        ) : isError ? (
          <InlineError
            className="mt-4"
            message={errorMessage ?? 'Failed to load demographics.'}
            onRetry={onRetry}
          />
        ) : !hasDistribution ? (
          <EmptyState
            className="mt-4"
            title="No demographic data"
            description="No male/female distribution data was returned for this date range."
          />
        ) : (
          <div className="mt-2 flex flex-col items-center">
            <div className="relative h-[210px] w-full max-w-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value ?? 0)}%`,
                      String(name),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] text-slate-500">Total Crowd</span>
                <span className="text-lg font-bold text-slate-900">100%</span>
              </div>
            </div>

            <div className="mt-2 w-full space-y-2 pt-2 text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <User
                  className="h-4 w-4 shrink-0"
                  style={{ color: MALE_COLOR }}
                  fill="currentColor"
                />
                <span className="font-semibold tabular-nums">{malePct}%</span>
                <span className="text-slate-500">Males</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <User
                  className="h-4 w-4 shrink-0"
                  style={{ color: FEMALE_COLOR }}
                  fill="currentColor"
                />
                <span className="font-semibold tabular-nums">{femalePct}%</span>
                <span className="text-slate-500">Females</span>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Right 2/3 Card: Demographics Analysis (Time-Series) */}
      <Card className="p-5 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-800">Demographics Analysis</h3>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: MALE_COLOR }}
              />
              Male
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: FEMALE_COLOR }}
              />
              Female
            </span>
          </div>
        </div>

        {isLoading ? (
          <SkeletonBlock className="h-[260px] w-full" />
        ) : isError ? (
          <InlineError
            message={errorMessage ?? 'Failed to load demographics timeline.'}
            onRetry={onRetry}
          />
        ) : chartData.length === 0 ? (
          <EmptyState
            title="No demographics timeline"
            description="No hourly demographic buckets were returned for the selected date range."
          />
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
                <defs>
                  <linearGradient id="maleGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={MALE_COLOR} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={MALE_COLOR} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="femaleGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={FEMALE_COLOR} stopOpacity={0.32} />
                    <stop offset="95%" stopColor={FEMALE_COLOR} stopOpacity={0.02} />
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
                  labelFormatter={(label) => `Time (${timeZone}): ${String(label)}`}
                />
                <Area
                  type="monotone"
                  dataKey="male"
                  name="Male"
                  stroke={MALE_COLOR}
                  strokeWidth={2}
                  fill="url(#maleGradient)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="female"
                  name="Female"
                  stroke={FEMALE_COLOR}
                  strokeWidth={2}
                  fill="url(#femaleGradient)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
