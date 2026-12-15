import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import {
  formatCalendarDateKey,
  getTodayCalendarDate,
  shiftCalendarDate,
} from '@/lib/date';

interface SiteDateSelectorProps {
  timeZone: string;
  selectedDateKey: string | undefined;
  activeDateKey: string;
  isToday: boolean;
  anchorNowMs: number;
  disabled?: boolean;
  onSelectToday: () => void;
  onSelectDateKey: (dateKey: string) => void;
}

/** Reusable site-timezone date selector matching the Figma "Today" calendar button. */
export function SiteDateSelector({
  timeZone,
  activeDateKey,
  isToday,
  anchorNowMs,
  disabled = false,
  onSelectToday,
  onSelectDateKey,
}: SiteDateSelectorProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const todayInSiteTz = getTodayCalendarDate(timeZone, anchorNowMs);
  const todayKeyInSiteTz = formatCalendarDateKey(todayInSiteTz);
  const yesterdayKeyInSiteTz = formatCalendarDateKey(shiftCalendarDate(todayInSiteTz, -1));

  const buttonLabel = isToday
    ? 'Today'
    : activeDateKey === yesterdayKeyInSiteTz
      ? 'Yesterday'
      : activeDateKey;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="true"
        aria-expanded={menuOpen}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
      >
        <Calendar className="h-4 w-4 text-slate-500" />
        <span>{buttonLabel}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 z-20 mt-2 w-60 space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onSelectToday();
                setMenuOpen(false);
              }}
              className="rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-[#00897b] cursor-pointer"
            >
              Today ({todayKeyInSiteTz})
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectDateKey(yesterdayKeyInSiteTz);
                setMenuOpen(false);
              }}
              className="rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-[#00897b] cursor-pointer"
            >
              Yesterday ({yesterdayKeyInSiteTz})
            </button>
          </div>

          <div className="border-t border-slate-100 pt-2">
            <label
              htmlFor="site-date-input"
              className="block text-[11px] font-medium text-slate-500"
            >
              Custom date ({timeZone})
            </label>
            <input
              id="site-date-input"
              name="siteDate"
              type="date"
              max={todayKeyInSiteTz}
              value={activeDateKey}
              onChange={(e) => {
                if (e.target.value) {
                  onSelectDateKey(e.target.value);
                  setMenuOpen(false);
                }
              }}
              className="mt-1 h-8 w-full rounded-md border border-slate-200 px-2 text-xs text-slate-700 focus:border-[#00897b] focus:outline-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
