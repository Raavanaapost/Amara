/**
 * Days when Tamil families remember all their ancestors together:
 * Thai Amavasai, Aadi Amavasai, and Mahalaya Amavasai at the end of
 * Mahalaya Paksham (in Purattasi).
 */
import { nextSankramanam, thithiOccurrences, type Place, type ThithiSpan } from './astro.js';
import { observedDayOf, tamilMonthOfSankramanam, type ThithiReference } from './remembrance.js';
import { diffDays, DAY_MS, zonedToUtc, type CivilDate } from './time.js';

function observedDayFor(span: ThithiSpan, place: Place, reference: ThithiReference): CivilDate {
  return observedDayOf(span, place, reference).day;
}

export type ObservanceKind = 'thai_amavasai' | 'aadi_amavasai' | 'mahalaya_paksham' | 'mahalaya_amavasai';

export interface Observance {
  kind: ObservanceKind;
  name: string;
  nameTa: string;
  /** The day itself, or the first day of a period. */
  date: CivilDate;
  /** Last day, for a period such as Mahalaya Paksham. */
  endDate?: CivilDate;
  description: string;
}

const AMAVASAI = 30;
const PRATHAMAI_OF_WANING_HALF = 16;

/** The Amavasai day(s) inside a Tamil solar month that begins in `year`, near `approxStart`. */
function amavasaiInMonth(month: number, year: number, approxStartMonthDay: [number, number], place: Place): CivilDate[] {
  const [mm, dd] = approxStartMonthDay;
  const estimate = new Date(Date.UTC(year, mm - 1, dd) - 10 * DAY_MS);
  const span = tamilMonthOfSankramanam(month, nextSankramanam(month, estimate), place);
  const from = new Date(zonedToUtc(span.firstDay, '00:00', place.timeZone).getTime() - 2 * DAY_MS);
  const to = new Date(zonedToUtc(span.lastDay, '23:59', place.timeZone).getTime() + 2 * DAY_MS);
  return thithiOccurrences(AMAVASAI, from, to)
    .map((s) => observedDayFor(s, place, 'aparahna'))
    .filter((day) => diffDays(day, span.firstDay) >= 0 && diffDays(span.lastDay, day) >= 0);
}

/**
 * Mahalaya Amavasai closes the lunar month that began while the Sun was in
 * Simmam, so it is the first new moon after the Sun enters Kanni (Purattasi).
 */
function mahalaya(year: number, place: Place): { paksham: CivilDate; amavasai: CivilDate } {
  const kanni = nextSankramanam(5, new Date(Date.UTC(year, 7, 20)));
  const [amavasai] = thithiOccurrences(AMAVASAI, kanni, new Date(kanni.getTime() + 31 * DAY_MS)).filter(
    (s) => s.end.getTime() > kanni.getTime(),
  );
  if (!amavasai) throw new Error(`No new moon found after Kanni sankramanam ${kanni.toISOString()}`);
  const [prathamai] = thithiOccurrences(
    PRATHAMAI_OF_WANING_HALF,
    new Date(amavasai.start.getTime() - 16 * DAY_MS),
    amavasai.start,
  ).slice(-1);
  if (!prathamai) throw new Error('No Prathamai found before Mahalaya Amavasai');
  return {
    paksham: observedDayFor(prathamai, place, 'sunrise'),
    amavasai: observedDayFor(amavasai, place, 'aparahna'),
  };
}

/** Ancestor remembrance days in a Gregorian year, as observed at a place. */
export function observancesInYear(year: number, place: Place): Observance[] {
  const list: Observance[] = [];
  const [thai] = amavasaiInMonth(9, year, [1, 14], place);
  if (thai) {
    list.push({
      kind: 'thai_amavasai',
      name: 'Thai Amavasai',
      nameTa: 'தை அமாவாசை',
      date: thai,
      description: 'The new moon of Thai, one of the three great days of tharpanam for all ancestors.',
    });
  }
  const [aadi] = amavasaiInMonth(3, year, [7, 16], place);
  if (aadi) {
    list.push({
      kind: 'aadi_amavasai',
      name: 'Aadi Amavasai',
      nameTa: 'ஆடி அமாவாசை',
      date: aadi,
      description: 'The new moon of Aadi, when families gather at rivers, the sea and temples to remember their ancestors.',
    });
  }
  const m = mahalaya(year, place);
  list.push({
    kind: 'mahalaya_paksham',
    name: 'Mahalaya Paksham',
    nameTa: 'மகாளய பட்சம்',
    date: m.paksham,
    endDate: m.amavasai,
    description: 'The fortnight of the ancestors, when departed family members are believed to visit.',
  });
  list.push({
    kind: 'mahalaya_amavasai',
    name: 'Mahalaya Amavasai',
    nameTa: 'மகாளய அமாவாசை',
    date: m.amavasai,
    description: 'The most important day of the year to remember all ancestors, even when their thithi is not known.',
  });
  return list.sort((a, b) => diffDays(a.date, b.date));
}

/** The next `count` observances on or after a day. */
export function upcomingObservances(fromDay: CivilDate, place: Place, count = 4): Observance[] {
  const year = Number(fromDay.slice(0, 4));
  const all = [...observancesInYear(year, place), ...observancesInYear(year + 1, place)];
  return all
    .filter((o) => diffDays(o.endDate ?? o.date, fromDay) >= 0)
    .slice(0, count);
}
