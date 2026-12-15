import { Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { EmptyState, InlineError, SkeletonBlock } from '@/components/common/QueryStateCard';
import { formatDwellMinutes, formatSiteClockTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { EntryExitRecord } from '@/types/analytics';

interface EntriesTableProps {
  records: EntryExitRecord[];
  timeZone: string;
  isInitialLoading: boolean;
  isPaginating: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || '?';
}

function formatGender(gender: string): string {
  const normalized = gender.trim().toLowerCase();
  if (normalized === 'male') return 'Male';
  if (normalized === 'female') return 'Female';
  return gender || '--';
}

function SeverityBadge({ severity }: { severity: string }) {
  const normalized = severity.trim().toLowerCase();
  const label = normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : '--';

  const styleClass =
    normalized === 'high'
      ? 'border-red-200 bg-red-50 text-red-700'
      : normalized === 'medium'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : normalized === 'low'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-slate-200 bg-slate-100 text-slate-600';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styleClass
      )}
    >
      {label}
    </span>
  );
}

export function EntriesTable({
  records,
  timeZone,
  isInitialLoading,
  isPaginating,
  isError,
  errorMessage,
  onRetry,
}: EntriesTableProps) {
  if (isInitialLoading) {
    return (
      <Card className="overflow-hidden p-4 space-y-3">
        <SkeletonBlock className="h-10 w-full" />
        {Array.from({ length: 6 }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-11 w-full" />
        ))}
      </Card>
    );
  }

  if (isError && records.length === 0) {
    return (
      <InlineError
        message={errorMessage ?? 'Unable to load visitor entry-exit records.'}
        onRetry={onRetry}
      />
    );
  }

  if (records.length === 0) {
    return (
      <Card className="p-4">
        <EmptyState
          title="No visitor entries found"
          description="No entry or exit records matched the selected site and date range."
        />
      </Card>
    );
  }

  return (
    <Card className="relative overflow-hidden">
      {isError && (
        <div className="border-b border-red-200 p-3">
          <InlineError
            message={errorMessage ?? 'Failed to load requested page.'}
            onRetry={onRetry}
          />
        </div>
      )}

      {isPaginating && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 border-b border-slate-100 bg-teal-50/60 px-4 py-1.5 text-xs font-medium text-[#00897b]"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading page...</span>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <table
          className={cn(
            'min-w-[760px] w-full border-collapse text-left text-sm transition-opacity',
            isPaginating && 'opacity-65'
          )}
        >
          <thead>
            <tr className="bg-[#e8e8e8] text-xs font-semibold text-slate-700">
              <th scope="col" className="px-4 py-3">
                Name
              </th>
              <th scope="col" className="px-4 py-3">
                Sex
              </th>
              <th scope="col" className="px-4 py-3">
                Zone
              </th>
              <th scope="col" className="px-4 py-3">
                Severity
              </th>
              <th scope="col" className="px-4 py-3">
                Entry
              </th>
              <th scope="col" className="px-4 py-3">
                Exit
              </th>
              <th scope="col" className="px-4 py-3">
                Dwell Time
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {records.map((record) => {
              const hasExited = record.exitUtc !== null;
              return (
                <tr
                  key={`${record.personId}-${record.entryUtc}`}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-slate-800">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-50 text-[11px] font-semibold text-[#00897b]"
                      >
                        {getInitials(record.personName)}
                      </span>
                      <span className="truncate">{record.personName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatGender(record.gender)}</td>
                  <td className="px-4 py-3 text-slate-600">{record.zoneName}</td>
                  <td className="px-4 py-3">
                    <SeverityBadge severity={record.severity} />
                  </td>
                  <td
                    className="px-4 py-3 text-slate-700 tabular-nums"
                    title={record.entryLocal}
                  >
                    {formatSiteClockTime(record.entryUtc, timeZone)}
                  </td>
                  <td
                    className="px-4 py-3 text-slate-700 tabular-nums"
                    title={record.exitLocal ?? 'Still inside venue'}
                  >
                    {hasExited && record.exitUtc !== null ? (
                      formatSiteClockTime(record.exitUtc, timeZone)
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        -- (In progress)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700 tabular-nums">
                    {record.dwellMinutes !== null ? (
                      formatDwellMinutes(record.dwellMinutes)
                    ) : (
                      <span className="text-slate-400">--</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
