/**
 * Death details and the yearly remembrance (thivasam / shraddham) dates.
 *
 * Default rule, used by most Tamil families: the yearly date is the day in
 * the same Tamil solar month on which the death thithi prevails during the
 * afternoon (aparahna) at the place where the rites are done. When the
 * thithi falls twice in that month the second day is used, unless it is the
 * day of sankramanam (the Sun entering the next sign), in which case the
 * other day is used. Families and priests differ, so every part of the rule
 * can be changed, and each date is a proposal for the family to confirm.
 */
import {
  aparahnaOf,
  dayInfo,
  hinduDayOf,
  nakshatramAt,
  nextSankramanam,
  overlapMs,
  previousSankramanam,
  sunRasiAt,
  thithiOccurrences,
  thithiSpanAt,
  type Place,
  type ThithiSpan,
} from './astro.js';
import { pakshaOf, tamilMonthName, thithiLabel, type Paksha } from './names.js';
import { addDays, civilDateOf, DAY_MS, diffDays, formatCivil, HOUR_MS, parseCivil, type CivilDate } from './time.js';

export type RemembranceCalendar = 'tamil_solar' | 'gregorian';
export type ThithiReference = 'aparahna' | 'sunrise';
export type RepeatedThithiChoice = 'second' | 'first';

export interface RemembranceRule {
  /** Which calendar the yearly date follows. */
  calendar: RemembranceCalendar;
  /** When in the day the thithi is checked. */
  thithiAt: ThithiReference;
  /** Which day to use when the thithi falls twice in the month. */
  whenTwice: RepeatedThithiChoice;
}

export const DEFAULT_RULE: RemembranceRule = {
  calendar: 'tamil_solar',
  thithiAt: 'aparahna',
  whenTwice: 'second',
};

export interface DeathDetails {
  deathAt: Date;
  /** Calendar date of death at the place of death. */
  civilDate: CivilDate;
  /** The sunrise-to-sunrise day of death (before sunrise counts as the previous day). */
  hinduDay: CivilDate;
  thithi: number;
  paksha: Paksha;
  thithiStart: Date;
  thithiEnd: Date;
  /** Tamil solar month index 0..11 (0 = Chithirai). */
  tamilMonth: number;
  /** Day of the Tamil month, 1-based. */
  tamilDay: number;
  /** When the Sun entered the sign that began the Tamil month of death. */
  tamilMonthStart: Date;
  /** Nakshatram of the Moon at the time of death, 1..27. */
  nakshatram: number;
  /** True when the death is within two hours of a thithi change, so an exact time matters. */
  nearThithiChange: boolean;
}

export interface TamilMonthSpan {
  month: number;
  sankramanam: Date;
  nextSankramanam: Date;
  firstDay: CivilDate;
  lastDay: CivilDate;
}

/** Tamil rule: the month starts on the day of sankramanam if it happens before sunset, else the next day. */
function monthStartDay(sankramanam: Date, place: Place): CivilDate {
  const day = civilDateOf(sankramanam, place.timeZone);
  return sankramanam.getTime() <= dayInfo(day, place).sunset.getTime() ? day : addDays(day, 1);
}

/** The Tamil month that begins with a given sankramanam, as observed at a place. */
export function tamilMonthOfSankramanam(month: number, sankramanam: Date, place: Place): TamilMonthSpan {
  const next = nextSankramanam((month + 1) % 12, sankramanam);
  return {
    month,
    sankramanam,
    nextSankramanam: next,
    firstDay: monthStartDay(sankramanam, place),
    lastDay: addDays(monthStartDay(next, place), -1),
  };
}

/** The Tamil solar month that a calendar day belongs to, at a place. */
export function tamilMonthOf(day: CivilDate, place: Place): TamilMonthSpan {
  const { sunset } = dayInfo(day, place);
  const month = sunRasiAt(sunset);
  return tamilMonthOfSankramanam(month, previousSankramanam(month, sunset), place);
}

export interface TamilDate {
  month: number;
  day: number;
  monthName: { en: string; ta: string };
}

export function tamilDateOf(day: CivilDate, place: Place): TamilDate & { span: TamilMonthSpan } {
  const span = tamilMonthOf(day, place);
  return { month: span.month, day: diffDays(day, span.firstDay) + 1, monthName: tamilMonthName(span.month), span };
}

export function computeDeathDetails(deathAt: Date, deathPlace: Place): DeathDetails {
  const span = thithiSpanAt(deathAt);
  const hinduDay = hinduDayOf(deathAt, deathPlace);
  const tamil = tamilDateOf(hinduDay, deathPlace);
  const nearThithiChange =
    deathAt.getTime() - span.start.getTime() < 2 * HOUR_MS || span.end.getTime() - deathAt.getTime() < 2 * HOUR_MS;
  return {
    deathAt,
    civilDate: civilDateOf(deathAt, deathPlace.timeZone),
    hinduDay,
    thithi: span.thithi,
    paksha: pakshaOf(span.thithi),
    thithiStart: span.start,
    thithiEnd: span.end,
    tamilMonth: tamil.month,
    tamilDay: tamil.day,
    tamilMonthStart: tamil.span.sankramanam,
    nakshatram: nakshatramAt(deathAt),
    nearThithiChange,
  };
}

export interface ObservedDay {
  day: CivilDate;
  /** How the day was chosen. */
  by: 'aparahna' | 'sunrise' | 'start';
}

/** The day a thithi occurrence is observed at a place, under the given reference rule. */
export function observedDayOf(span: ThithiSpan, place: Place, reference: ThithiReference): ObservedDay {
  const startDay = civilDateOf(span.start, place.timeZone);
  const candidates = [-1, 0, 1, 2].map((n) => addDays(startDay, n));
  if (reference === 'aparahna') {
    let best: CivilDate | null = null;
    let bestOverlap = 0;
    for (const day of candidates) {
      const covered = overlapMs(span, aparahnaOf(day, place));
      if (covered > bestOverlap) {
        best = day;
        bestOverlap = covered;
      }
    }
    if (best) return { day: best, by: 'aparahna' };
  }
  for (const day of candidates) {
    const { sunrise } = dayInfo(day, place);
    if (sunrise.getTime() >= span.start.getTime() && sunrise.getTime() < span.end.getTime()) {
      return { day, by: 'sunrise' };
    }
  }
  // The thithi begins and ends between two sunrises: use the day it begins.
  return { day: hinduDayOf(span.start, place), by: 'start' };
}

export interface RemembranceDate {
  kind: 'thivasam' | 'death_anniversary';
  date: CivilDate;
  /** Which anniversary this is (1 = first year after the death). */
  anniversary: number;
  thithi?: number;
  tamilMonth?: number;
  tamilDay?: number;
  notes: string[];
  needsConfirmation: boolean;
}

function isSankramanamDay(day: CivilDate, place: Place, month: TamilMonthSpan): boolean {
  const { sunrise, sunset } = dayInfo(day, place);
  return [month.sankramanam, month.nextSankramanam].some(
    (s) => s.getTime() >= sunrise.getTime() && s.getTime() <= sunset.getTime(),
  );
}

interface Candidate {
  day: CivilDate;
  span: ThithiSpan;
}

function candidatesInMonth(thithi: number, month: TamilMonthSpan, place: Place, reference: ThithiReference): Candidate[] {
  const from = new Date(dayInfo(month.firstDay, place).sunrise.getTime() - 2 * DAY_MS);
  const to = new Date(dayInfo(month.lastDay, place).sunset.getTime() + 2 * DAY_MS);
  const result: Candidate[] = [];
  for (const span of thithiOccurrences(thithi, from, to)) {
    const { day } = observedDayOf(span, place, reference);
    if (diffDays(day, month.firstDay) >= 0 && diffDays(month.lastDay, day) >= 0) result.push({ day, span });
  }
  return result;
}

/** Picks the remembrance day within one Tamil month, applying the family's rule. */
export function thivasamInMonth(
  thithi: number,
  month: TamilMonthSpan,
  place: Place,
  rule: RemembranceRule,
): { day: CivilDate; notes: string[]; needsConfirmation: boolean } {
  const monthName = tamilMonthName(month.month).en;
  const found = candidatesInMonth(thithi, month, place, rule.thithiAt);
  const notes: string[] = [];

  if (found.length === 1) return { day: found[0]!.day, notes, needsConfirmation: false };

  if (found.length >= 2) {
    const [first, second] = [found[0]!, found[found.length - 1]!];
    const preferred = rule.whenTwice === 'second' ? second : first;
    const other = preferred === second ? first : second;
    notes.push(
      `${thithiLabel(thithi).en} falls twice in ${monthName} this year. The ${rule.whenTwice} day is used.`,
    );
    const preferredFlawed = isSankramanamDay(preferred.day, place, month);
    const otherFlawed = isSankramanamDay(other.day, place, month);
    if (preferredFlawed && !otherFlawed) {
      notes.push('That day is a sankramanam (the start of a Tamil month), so the other day is used.');
      return { day: other.day, notes, needsConfirmation: false };
    }
    if (preferredFlawed && otherFlawed) {
      notes.push('Both days are sankramanam days. Please confirm the day with your priest.');
      return { day: preferred.day, notes, needsConfirmation: true };
    }
    return { day: preferred.day, notes, needsConfirmation: false };
  }

  // The thithi is not observed on any day of this month (a short month). Use the nearest day.
  const from = new Date(dayInfo(month.firstDay, place).sunrise.getTime() - 20 * DAY_MS);
  const to = new Date(dayInfo(month.lastDay, place).sunset.getTime() + 20 * DAY_MS);
  let nearest: CivilDate | null = null;
  let nearestGap = Infinity;
  for (const span of thithiOccurrences(thithi, from, to)) {
    const { day } = observedDayOf(span, place, rule.thithiAt);
    const gap = Math.min(Math.abs(diffDays(day, month.firstDay)), Math.abs(diffDays(day, month.lastDay)));
    if (gap < nearestGap) {
      nearest = day;
      nearestGap = gap;
    }
  }
  if (!nearest) throw new Error(`No occurrence of thithi ${thithi} near ${monthName} ${month.firstDay}`);
  notes.push(
    `${thithiLabel(thithi).en} does not fall within ${monthName} this year, so the nearest day is shown. Please confirm it with your priest.`,
  );
  return { day: nearest, notes, needsConfirmation: true };
}

/** Mean sidereal year in days, used to step from one year's month to the next. */
const SIDEREAL_YEAR_DAYS = 365.256363;

export interface RemembranceOptions {
  rule?: RemembranceRule;
  /** Number of yearly dates to return. Defaults to 100. */
  years?: number;
  /** Only return dates on or after this day. Defaults to the first anniversary. */
  fromDay?: CivilDate;
}

/**
 * Yearly remembrance dates following a death.
 * `ritesPlace` is where the rites are done; sunrise, sunset and the calendar
 * day are taken there, so the same death can give a different date in Toronto
 * than in Jaffna.
 */
export function remembranceDates(
  death: DeathDetails,
  ritesPlace: Place,
  options: RemembranceOptions = {},
): RemembranceDate[] {
  const rule = options.rule ?? DEFAULT_RULE;
  const years = options.years ?? 100;
  const fromDay = options.fromDay;
  const results: RemembranceDate[] = [];

  if (rule.calendar === 'gregorian') {
    const [y, m, d] = parseCivil(death.civilDate);
    for (let n = 1; results.length < years && n < years + 400; n++) {
      const year = y + n;
      const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      const day = m === 2 && d === 29 && !isLeap ? formatCivil(year, 2, 28) : formatCivil(year, m, d);
      if (fromDay && diffDays(day, fromDay) < 0) continue;
      results.push({ kind: 'death_anniversary', date: day, anniversary: n, notes: [], needsConfirmation: false });
    }
    return results;
  }

  const deathSankramanam = death.tamilMonthStart;
  const startYear = fromDay
    ? Math.max(1, Math.floor(diffDays(fromDay, death.hinduDay) / SIDEREAL_YEAR_DAYS))
    : 1;
  for (let n = startYear; results.length < years && n < startYear + years + 2; n++) {
    const estimate = new Date(deathSankramanam.getTime() + (n * SIDEREAL_YEAR_DAYS - 15) * DAY_MS);
    const sankramanam = nextSankramanam(death.tamilMonth, estimate);
    const month = tamilMonthOfSankramanam(death.tamilMonth, sankramanam, ritesPlace);
    const pick = thivasamInMonth(death.thithi, month, ritesPlace, rule);
    if (fromDay && diffDays(pick.day, fromDay) < 0) continue;
    results.push({
      kind: 'thivasam',
      date: pick.day,
      anniversary: n,
      thithi: death.thithi,
      tamilMonth: death.tamilMonth,
      tamilDay: diffDays(pick.day, month.firstDay) + 1,
      notes: pick.notes,
      needsConfirmation: pick.needsConfirmation,
    });
  }
  return results;
}
