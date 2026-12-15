import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  ChevronDown,
  Loader2,
  MapPin,
  Menu,
  RefreshCw,
} from 'lucide-react';
import { AlertsDrawer } from '@/features/alerts/AlertsDrawer';
import { useAuth } from '@/features/auth/AuthContext';
import { useSite } from '@/features/sites/SiteContext';
import { useSocket } from '@/features/socket/SocketContext';
import { cn } from '@/lib/utils';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

function getInitials(nameOrEmail: string | undefined): string {
  if (!nameOrEmail) return 'U';
  const cleaned = nameOrEmail.trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const { user } = useAuth();
  const { sites, selectedSite, selectedSiteId, selectSite, isLoading, isError, refetch } =
    useSite();
  const {
    status: socketStatus,
    alerts,
    unreadCount,
    markAlertRead,
    markAllAlertsRead,
    clearAlerts,
  } = useSocket();

  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ar'>('en');

  const siteMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (siteMenuRef.current && !siteMenuRef.current.contains(target)) {
        setSiteMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSiteMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const activeTimeZone = selectedSite?.timezone ?? 'UTC';

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        {/* Left: Mobile Menu + Brand Title + Divider + Site Selector */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <span className="hidden text-sm font-semibold text-slate-800 sm:inline">
            Crowd Solutions
          </span>

          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-slate-200 sm:inline-block"
          />

          {/* Site Selector */}
          <div ref={siteMenuRef} className="relative min-w-0">
            {isError ? (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Failed to load sites</span>
                <button
                  type="button"
                  onClick={refetch}
                  className="inline-flex items-center gap-1 font-medium underline hover:text-red-900 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSiteMenuOpen((prev) => !prev)}
                disabled={isLoading || sites.length === 0}
                aria-haspopup="listbox"
                aria-expanded={siteMenuOpen}
                aria-label="Select site"
                className="flex max-w-[220px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70 sm:max-w-[280px] cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#00897b]" />
                ) : (
                  <MapPin className="h-4 w-4 shrink-0 text-slate-500" />
                )}
                <span className="truncate">
                  {isLoading
                    ? 'Loading sites...'
                    : selectedSite?.name ?? 'No sites available'}
                </span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-slate-400 transition-transform',
                    siteMenuOpen && 'rotate-180'
                  )}
                />
              </button>
            )}

            {siteMenuOpen && sites.length > 0 && (
              <div
                role="listbox"
                aria-label="Available sites"
                className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                {sites.map((site) => {
                  const isSelected = site.siteId === selectedSiteId;
                  return (
                    <button
                      key={site.siteId}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        selectSite(site.siteId);
                        setSiteMenuOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-teal-50 text-[#00897b] font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{site.name}</div>
                        <div className="truncate text-xs text-slate-400">
                          {site.city}, {site.country}
                        </div>
                      </div>
                      {isSelected && <Check className="h-4 w-4 shrink-0 text-[#00897b]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Language Toggle + Notification Bell + User Avatar */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            role="group"
            aria-label="Language selector"
            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer',
                language === 'en'
                  ? 'bg-[#26a69a] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              En
            </button>
            <button
              type="button"
              onClick={() => setLanguage('ar')}
              aria-pressed={language === 'ar'}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer',
                language === 'ar'
                  ? 'bg-[#26a69a] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              ع
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAlertsOpen(true)}
            aria-label={
              unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
            }
            aria-expanded={alertsOpen}
            className="relative rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span
                aria-label={`${unreadCount} unread alerts`}
                className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          <div
            title={user ? `${user.name} (${user.email})` : 'Signed-in user'}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1c4242] text-xs font-semibold text-white ring-2 ring-teal-500/20 select-none"
          >
            {getInitials(user?.name ?? user?.email)}
          </div>
        </div>
      </header>

      <AlertsDrawer
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        siteName={selectedSite?.name}
        timeZone={activeTimeZone}
        socketStatus={socketStatus}
        alerts={alerts}
        unreadCount={unreadCount}
        onMarkRead={markAlertRead}
        onMarkAllRead={markAllAlertsRead}
        onClear={clearAlerts}
      />
    </>
  );
}
