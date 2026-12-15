import { useEffect } from 'react';
import { CheckCheck, MapPin, Trash2, X } from 'lucide-react';
import { formatSiteClockTime } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { AlertNotification, SocketConnectionStatus } from '@/types/socket';

interface AlertsDrawerProps {
  open: boolean;
  onClose: () => void;
  siteName: string | undefined;
  timeZone: string;
  socketStatus: SocketConnectionStatus;
  alerts: AlertNotification[];
  unreadCount: number;
  onMarkRead: (eventId: string) => void;
  onMarkAllRead: () => void;
  onClear: () => void;
}

function formatAlertAction(direction: string | undefined): string {
  if (!direction) return '';
  const normalized = direction.trim().toLowerCase();
  if (normalized === 'entry' || normalized === 'zone-entry') return 'Entered';
  if (normalized === 'exit' || normalized === 'zone-exit') return 'Exited';
  return direction;
}

function formatAlertDateTime(epochMs: number, timeZone: string): string {
  const datePart = new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  }).format(new Date(epochMs));
  const timePart = formatSiteClockTime(epochMs, timeZone);
  return `${datePart}  ${timePart}`;
}

function getSeverityBadgeClass(severity: string | undefined): string {
  const normalized = (severity ?? '').trim().toLowerCase();
  if (normalized === 'high') return 'bg-red-600 text-white';
  if (normalized === 'medium') return 'bg-amber-500 text-white';
  if (normalized === 'low') return 'bg-emerald-500 text-white';
  return 'bg-slate-500 text-white';
}

export function AlertsDrawer({
  open,
  onClose,
  siteName,
  timeZone,
  socketStatus,
  alerts,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  onClear,
}: AlertsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Alert notifications">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-sm flex-col rounded-l-2xl bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Alerts</h2>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-medium capitalize',
                  socketStatus === 'connected'
                    ? 'bg-emerald-50 text-emerald-700'
                    : socketStatus === 'reconnecting' || socketStatus === 'connecting'
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-slate-100 text-slate-600'
                )}
              >
                {socketStatus}
              </span>
            </div>
            {siteName && (
              <p className="truncate text-[11px] text-slate-400">Filtered for {siteName}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions Bar */}
        {alerts.length > 0 && (
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-2">
            <span className="text-[11px] text-slate-500">
              {unreadCount > 0 ? `${unreadCount} unread` : `${alerts.length} total`}
            </span>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#00897b] hover:bg-teal-50 cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark read
                </button>
              )}
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Alert Cards List */}
        <div className="flex-1 overflow-y-auto p-4">
          {alerts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <p className="text-sm font-medium text-slate-600">
                No alerts for {siteName ?? 'this site'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Incoming zone entry and exit alerts will appear here in real time.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {alerts.map((alert) => {
                const actionWord = formatAlertAction(alert.direction);
                const headline = `${alert.personName ?? 'Visitor'}${actionWord ? ` ${actionWord}` : ''}`;

                return (
                  <li key={alert.eventId}>
                    <button
                      type="button"
                      onClick={() => onMarkRead(alert.eventId)}
                      className={cn(
                        'w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                        !alert.read
                          ? 'border-teal-400 bg-teal-50/70 hover:bg-teal-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      )}
                    >
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatAlertDateTime(alert.ts, timeZone)}
                      </p>

                      <p className="mt-1 text-sm font-semibold text-slate-900">{headline}</p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                          {alert.zoneName && (
                            <>
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              <span className="truncate">{alert.zoneName}</span>
                            </>
                          )}
                        </div>

                        {alert.severity && (
                          <span
                            className={cn(
                              'shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold capitalize',
                              getSeverityBadgeClass(alert.severity)
                            )}
                          >
                            {alert.severity}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
