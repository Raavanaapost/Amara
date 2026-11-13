/**
 * Civil dates and time zones.
 *
 * A civil date is a plain 'YYYY-MM-DD' string: the date printed on a calendar
 * in a given place. Instants are JavaScript Dates (UTC). Conversions use the
 * IANA time zone database built into Node.js and browsers (Intl), which also
 * knows historical offsets, so deaths decades ago convert correctly.
 */

export type CivilDate = string;

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

const CIVIL_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseCivil(date: CivilDate): [number, number, number] {
  const m = CIVIL_RE.exec(date);
  if (!m) throw new RangeError(`Invalid civil date "${date}", expected YYYY-MM-DD`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function formatCivil(year: number, month: number, day: number): CivilDate {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isValidCivil(date: string): boolean {
  if (!CIVIL_RE.test(date)) return false;
  const [y, m, d] = parseCivil(date);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function addDays(date: CivilDate, days: number): CivilDate {
  const [y, m, d] = parseCivil(date);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return formatCivil(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Whole days from b to a (a - b). */
export function diffDays(a: CivilDate, b: CivilDate): number {
  const [ay, am, ad] = parseCivil(a);
  const [by, bm, bd] = parseCivil(b);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / DAY_MS);
}

/** ISO weekday name for a civil date. */
export function weekdayOf(date: CivilDate): string {
  const [y, m, d] = parseCivil(date);
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  ]!;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((p) => p.type === type);
    if (!part) throw new Error(`Missing ${type} when formatting ${instant.toISOString()} in ${timeZone}`);
    return Number(part.value);
  };
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset of local time from UTC at the given instant, in milliseconds. */
export function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return localAsUtc - wholeSeconds;
}

/** Converts a local wall-clock time in a time zone to a UTC instant. */
export function zonedToUtc(date: CivilDate, time: string, timeZone: string): Date {
  const [y, m, d] = parseCivil(date);
  const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!tm) throw new RangeError(`Invalid time "${time}", expected HH:mm`);
  const guess = Date.UTC(y, m - 1, d, Number(tm[1]), Number(tm[2]), Number(tm[3] ?? 0));
  const first = timeZoneOffsetMs(new Date(guess), timeZone);
  let utc = guess - first;
  const second = timeZoneOffsetMs(new Date(utc), timeZone);
  if (second !== first) utc = guess - second;
  return new Date(utc);
}

/** The calendar date at an instant, as seen in a time zone. */
export function civilDateOf(instant: Date, timeZone: string): CivilDate {
  const p = zonedParts(instant, timeZone);
  return formatCivil(p.year, p.month, p.day);
}

/** Local wall-clock time 'HH:mm' at an instant in a time zone. */
export function localTimeOf(instant: Date, timeZone: string): string {
  const p = zonedParts(instant, timeZone);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}
