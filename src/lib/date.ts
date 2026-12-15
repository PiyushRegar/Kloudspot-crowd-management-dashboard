export interface CalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export interface AnalyticsRangePair {
  dateKey: string;
  isToday: boolean;
  todayRange: { fromUtc: number; toUtc: number };
  yesterdayRange: { fromUtc: number; toUtc: number };
}

function getDatePartsInTimeZone(epochMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Convert a wall-clock date/time in an IANA timezone to UTC epoch milliseconds.
 * Performs two adjustment passes so DST boundaries are resolved accurately without
 * relying on the browser's local timezone.
 */
export function zonedDateTimeToUtcMs(
  date: CalendarDate,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string
): number {
  const targetAsUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute, second, 0);
  let utcGuess = targetAsUtc;

  for (let pass = 0; pass < 2; pass += 1) {
    const observed = getDatePartsInTimeZone(utcGuess, timeZone);
    const observedAsUtc = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second,
      0
    );
    const diff = observedAsUtc - targetAsUtc;
    if (diff === 0) break;
    utcGuess -= diff;
  }

  return utcGuess + ms;
}

/** Return the current calendar date (YYYY, M, D) in the given IANA timezone. */
export function getTodayCalendarDate(timeZone: string, nowMs: number = Date.now()): CalendarDate {
  const parts = getDatePartsInTimeZone(nowMs, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

export function formatCalendarDateKey(date: CalendarDate): string {
  const y = String(date.year).padStart(4, '0');
  const m = String(date.month).padStart(2, '0');
  const d = String(date.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseCalendarDateKey(dateKey: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function shiftCalendarDate(date: CalendarDate, deltaDays: number): CalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + deltaDays));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/**
 * Build today's UTC range and the equivalent previous-day UTC range in the site's timezone.
 * When `selectedDate` is today, `yesterdayRange.toUtc` matches the elapsed duration so far
 * for a fair mid-day comparison.
 */
export function buildAnalyticsRangePair(
  timeZone: string,
  selectedDateKey?: string,
  nowMs: number = Date.now()
): AnalyticsRangePair {
  const todayDate = getTodayCalendarDate(timeZone, nowMs);
  const todayKey = formatCalendarDateKey(todayDate);

  const parsedSelected = selectedDateKey ? parseCalendarDateKey(selectedDateKey) : null;
  const activeDate = parsedSelected ?? todayDate;
  const dateKey = formatCalendarDateKey(activeDate);
  const isToday = dateKey === todayKey;

  const startUtc = zonedDateTimeToUtcMs(activeDate, 0, 0, 0, 0, timeZone);
  const endOfDayUtc = zonedDateTimeToUtcMs(activeDate, 23, 59, 59, 999, timeZone);
  const toUtc = isToday ? Math.min(Math.max(nowMs, startUtc + 1000), endOfDayUtc) : endOfDayUtc;

  const previousDate = shiftCalendarDate(activeDate, -1);
  const prevStartUtc = zonedDateTimeToUtcMs(previousDate, 0, 0, 0, 0, timeZone);
  const prevEndOfDayUtc = zonedDateTimeToUtcMs(previousDate, 23, 59, 59, 999, timeZone);
  const elapsedMs = Math.max(1000, toUtc - startUtc);
  const prevToUtc = isToday
    ? Math.min(prevStartUtc + elapsedMs, prevEndOfDayUtc)
    : prevEndOfDayUtc;

  return {
    dateKey,
    isToday,
    todayRange: { fromUtc: startUtc, toUtc },
    yesterdayRange: { fromUtc: prevStartUtc, toUtc: prevToUtc },
  };
}

/** Format an epoch-ms timestamp as HH:mm in the site's IANA timezone. */
export function formatSiteHourLabel(epochMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(epochMs));
}

/** Format an epoch-ms timestamp as readable time (e.g., 11:05 AM) in the site's IANA timezone. */
export function formatSiteClockTime(epochMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(epochMs));
}

/** Return the current epoch-ms floored to the start of the current minute. */
export function getCurrentMinuteEpochMs(): number {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

/** Format dwell duration in minutes as `MMmin SSsec` (e.g., 08min 30sec). */
export function formatDwellMinutes(avgDwellMinutes: number): string {
  if (!Number.isFinite(avgDwellMinutes) || avgDwellMinutes <= 0) {
    return '00min 00sec';
  }
  const totalSeconds = Math.round(avgDwellMinutes * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}min ${String(seconds).padStart(2, '0')}sec`;
}

/** Compute percentage change ((today - yesterday) / yesterday) * 100, or null when baseline is 0. */
export function computePercentChange(today: number, yesterday: number): number | null {
  if (!Number.isFinite(today) || !Number.isFinite(yesterday) || yesterday <= 0) {
    return null;
  }
  return ((today - yesterday) / yesterday) * 100;
}
