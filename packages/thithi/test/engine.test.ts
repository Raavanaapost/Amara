import { describe, expect, it } from 'vitest';
import {
  addDays,
  aparahnaOf,
  civilDateOf,
  computeDeathDetails,
  dayInfo,
  DEFAULT_RULE,
  diffDays,
  nakshatramName,
  nextSankramanam,
  observancesInYear,
  remembranceDates,
  tamilDateOf,
  thithiAt,
  thithiLabel,
  thithiName,
  thithiSpanAt,
  upcomingObservances,
  zonedToUtc,
  type Place,
} from '../src/index.js';

const chennai: Place = { latitude: 13.0827, longitude: 80.2707, timeZone: 'Asia/Kolkata' };
const jaffna: Place = { latitude: 9.6615, longitude: 80.0255, timeZone: 'Asia/Colombo' };
const toronto: Place = { latitude: 43.6532, longitude: -79.3832, timeZone: 'America/Toronto' };
const london: Place = { latitude: 51.5074, longitude: -0.1278, timeZone: 'Europe/London' };

const MINUTE = 60_000;

describe('civil dates and time zones', () => {
  it('converts wall-clock time across daylight saving changes', () => {
    expect(zonedToUtc('2024-03-10', '03:30', 'America/Toronto').toISOString()).toBe('2024-03-10T07:30:00.000Z');
    expect(zonedToUtc('2024-01-10', '03:30', 'America/Toronto').toISOString()).toBe('2024-01-10T08:30:00.000Z');
    expect(zonedToUtc('2024-06-01', '12:00', 'Asia/Colombo').toISOString()).toBe('2024-06-01T06:30:00.000Z');
  });

  it('uses historical offsets', () => {
    // Sri Lanka was on UTC+6:00 from late 1996 until 2006
    expect(zonedToUtc('2000-01-01', '12:00', 'Asia/Colombo').toISOString()).toBe('2000-01-01T06:00:00.000Z');
    expect(zonedToUtc('2010-01-01', '12:00', 'Asia/Colombo').toISOString()).toBe('2010-01-01T06:30:00.000Z');
  });

  it('does calendar arithmetic', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2023-12-31', 1)).toBe('2024-01-01');
    expect(diffDays('2025-01-01', '2024-01-01')).toBe(366);
    expect(civilDateOf(new Date('2024-01-01T20:00:00Z'), 'Asia/Kolkata')).toBe('2024-01-02');
  });
});

describe('names', () => {
  it('names thithis in English and Tamil', () => {
    expect(thithiName(15).en).toBe('Pournami');
    expect(thithiName(30).ta).toBe('அமாவாசை');
    expect(thithiLabel(27).en).toBe('Theipirai Dwadasi');
    expect(thithiLabel(4).en).toBe('Valarpirai Chathurthi');
    expect(nakshatramName(1).en).toBe('Ashwini');
    expect(nakshatramName(27).en).toBe('Revathi');
    expect(() => thithiName(31)).toThrow(RangeError);
  });
});

describe('thithi', () => {
  it('finds the thithi running at an instant and its bounds', () => {
    // Annular solar eclipse, new moon at 2024-10-02 18:49 UTC
    const span = thithiSpanAt(new Date('2024-10-02T12:00:00Z'));
    expect(span.thithi).toBe(30);
    expect(Math.abs(span.end.getTime() - Date.parse('2024-10-02T18:49:00Z'))).toBeLessThan(3 * MINUTE);
    expect(thithiAt(new Date('2024-10-02T19:00:00Z'))).toBe(1);
  });
});

describe('sankramanam (start of the Tamil month)', () => {
  // Published by Drik Panchang (Lahiri), converted to UTC.
  const published: [number, string, string][] = [
    [0, '2023-04-01', '2023-04-14T09:42:00Z'],
    [9, '2024-01-01', '2024-01-14T21:24:00Z'],
    [9, '2025-01-01', '2025-01-14T03:33:00Z'],
    [0, '2025-04-01', '2025-04-13T22:00:00Z'],
    [9, '2026-01-01', '2026-01-14T09:43:00Z'],
  ];
  it.each(published)('sign %i after %s matches %s within two minutes', (rasi, from, expected) => {
    const found = nextSankramanam(rasi, new Date(from));
    expect(Math.abs(found.getTime() - Date.parse(expected))).toBeLessThan(2 * MINUTE);
  });

  it('starts Tamil months on the right day (sunset rule)', () => {
    expect(tamilDateOf('2023-04-14', chennai)).toMatchObject({ month: 0, day: 1 });
    // Sankramanam at 21:04 IST on 13 April 2024, after sunset, so Chithirai begins the next day.
    expect(tamilDateOf('2024-04-13', chennai)).toMatchObject({ month: 11, day: 31 });
    expect(tamilDateOf('2024-04-14', chennai)).toMatchObject({ month: 0, day: 1 });
    expect(tamilDateOf('2025-04-14', chennai)).toMatchObject({ month: 0, day: 1 });
    expect(tamilDateOf('2024-01-15', chennai)).toMatchObject({ month: 9, day: 1 });
    expect(tamilDateOf('2025-01-14', chennai)).toMatchObject({ month: 9, day: 1 });
    expect(tamilDateOf('2026-01-14', chennai)).toMatchObject({ month: 9, day: 1 });
  });
});

describe('ancestor days', () => {
  const expected: Record<number, Record<string, string>> = {
    2023: { thai_amavasai: '2023-01-21', aadi_amavasai: '2023-07-17', mahalaya_amavasai: '2023-10-14' },
    2024: { thai_amavasai: '2024-02-09', aadi_amavasai: '2024-08-04', mahalaya_amavasai: '2024-10-02' },
    2025: { thai_amavasai: '2025-01-29', aadi_amavasai: '2025-07-24', mahalaya_amavasai: '2025-09-21' },
    2026: { thai_amavasai: '2026-01-18', aadi_amavasai: '2026-08-12', mahalaya_amavasai: '2026-10-10' },
  };
  it.each(Object.keys(expected).map(Number))('matches the Chennai calendar in %i', (year) => {
    const found = Object.fromEntries(observancesInYear(year, chennai).map((o) => [o.kind, o.date]));
    expect(found).toMatchObject(expected[year]!);
  });

  it('gives Mahalaya Paksham as a fortnight ending on Mahalaya Amavasai', () => {
    const paksham = observancesInYear(2025, chennai).find((o) => o.kind === 'mahalaya_paksham')!;
    expect(paksham.date).toBe('2025-09-08');
    expect(paksham.endDate).toBe('2025-09-21');
  });

  it('lists upcoming days from a date', () => {
    const next = upcomingObservances('2026-10-20', chennai, 3);
    expect(next.map((o) => o.kind)).toEqual(['thai_amavasai', 'aadi_amavasai', 'mahalaya_paksham']);
    expect(next[0]!.date.startsWith('2027-')).toBe(true);
  });
});

describe('death details', () => {
  it('works out thithi, Tamil month and nakshatram from the time and place of death', () => {
    const d = computeDeathDetails(zonedToUtc('2019-09-25', '14:30', 'Asia/Colombo'), jaffna);
    expect(d.thithi).toBe(27);
    expect(d.paksha).toBe('krishna');
    expect(d.tamilMonth).toBe(5);
    expect(d.tamilDay).toBe(9);
    expect(d.nakshatram).toBeGreaterThanOrEqual(1);
    expect(d.nakshatram).toBeLessThanOrEqual(27);
    // The thithi changed about 20 minutes before the death.
    expect(d.nearThithiChange).toBe(true);
  });

  it('counts a death before sunrise as part of the previous day', () => {
    const d = computeDeathDetails(zonedToUtc('2021-03-10', '03:00', 'Asia/Colombo'), jaffna);
    expect(d.civilDate).toBe('2021-03-10');
    expect(d.hinduDay).toBe('2021-03-09');
  });
});

describe('yearly remembrance dates', () => {
  const deaths: [string, string, string, Place][] = [
    ['2019-09-25', '14:30', 'Asia/Colombo', jaffna],
    ['2008-01-03', '23:10', 'Asia/Kolkata', chennai],
    ['1995-06-18', '06:40', 'Asia/Colombo', jaffna],
    ['2016-12-20', '09:15', 'America/Toronto', toronto],
    ['2022-08-01', '17:45', 'Europe/London', london],
  ];

  it.each(deaths)('keeps the thithi and the Tamil month for 100 years (death %s %s)', (date, time, tz, place) => {
    const death = computeDeathDetails(zonedToUtc(date, time, tz), place);
    const dates = remembranceDates(death, place, { years: 100 });
    expect(dates).toHaveLength(100);
    let previous = death.hinduDay;
    for (const r of dates) {
      const gap = diffDays(r.date, previous);
      expect(gap).toBeGreaterThan(300);
      expect(gap).toBeLessThan(420);
      previous = r.date;
      if (r.needsConfirmation) continue;
      expect(tamilDateOf(r.date, place).month).toBe(death.tamilMonth);
      // The death thithi is in force during that afternoon, or at sunrise when it misses the afternoon.
      const { start, end } = aparahnaOf(r.date, place);
      const { sunrise } = dayInfo(r.date, place);
      const inForce = [start, end, sunrise].some((t) => thithiAt(t) === death.thithi);
      const spans = [start, end].map((t) => thithiSpanAt(t));
      const touches = spans.some((s) => s.thithi === death.thithi) || inForce;
      expect(touches).toBe(true);
    }
  });

  it('gives a different day where the rites are done when the afternoon differs', () => {
    const death = computeDeathDetails(zonedToUtc('2019-09-25', '14:30', 'Asia/Colombo'), jaffna);
    const inJaffna = remembranceDates(death, jaffna, { years: 10 }).map((r) => r.date);
    const inToronto = remembranceDates(death, toronto, { years: 10 }).map((r) => r.date);
    expect(inJaffna).not.toEqual(inToronto);
    inJaffna.forEach((day, i) => expect(Math.abs(diffDays(day, inToronto[i]!))).toBeLessThanOrEqual(1));
  });

  it('returns only dates from a given day onwards', () => {
    const death = computeDeathDetails(zonedToUtc('2019-09-25', '14:30', 'Asia/Colombo'), jaffna);
    const next = remembranceDates(death, jaffna, { years: 10, fromDay: '2026-10-20' });
    expect(next).toHaveLength(10);
    expect(diffDays(next[0]!.date, '2026-10-20')).toBeGreaterThanOrEqual(0);
    expect(next[0]!.anniversary).toBe(8);
  });

  it('follows the sunrise rule when the family asks for it', () => {
    const death = computeDeathDetails(zonedToUtc('2019-09-25', '14:30', 'Asia/Colombo'), jaffna);
    const dates = remembranceDates(death, jaffna, { years: 20, rule: { ...DEFAULT_RULE, thithiAt: 'sunrise' } });
    for (const r of dates.filter((d) => !d.needsConfirmation && d.notes.length === 0)) {
      const atSunrise = thithiAt(dayInfo(r.date, jaffna).sunrise);
      const atNextSunrise = thithiAt(dayInfo(addDays(r.date, 1), jaffna).sunrise);
      // Either the thithi is in force at sunrise, or it is skipped (begins and ends before the next sunrise).
      expect(atSunrise === death.thithi || (atSunrise !== death.thithi && atNextSunrise !== death.thithi)).toBe(true);
    }
  });

  it('notes when the thithi falls twice in the month', () => {
    const death = computeDeathDetails(zonedToUtc('2019-09-25', '14:30', 'Asia/Colombo'), jaffna);
    const dates = remembranceDates(death, jaffna, { years: 100 });
    const twice = dates.filter((d) => d.notes.some((n) => n.includes('falls twice')));
    expect(twice.length).toBeGreaterThan(0);
    const firstRule = remembranceDates(death, jaffna, { years: 100, rule: { ...DEFAULT_RULE, whenTwice: 'first' } });
    const changed = firstRule.filter((d, i) => d.date !== dates[i]!.date);
    // When the first day is a sankramanam, the other (second) day is kept.
    const keptForSankramanam = firstRule.filter((d) => d.notes.some((n) => n.includes('sankramanam')));
    expect(changed.length + keptForSankramanam.length).toBe(twice.length);
    expect(changed.length).toBeGreaterThan(0);
    for (const d of changed) {
      const other = dates.find((x) => x.anniversary === d.anniversary)!;
      expect(diffDays(other.date, d.date)).toBeGreaterThan(25);
    }
  });

  it('keeps 29 February deaths on 28 February in other years for the plain anniversary', () => {
    const death = computeDeathDetails(zonedToUtc('2020-02-29', '10:00', 'Asia/Colombo'), jaffna);
    const dates = remembranceDates(death, jaffna, { years: 5, rule: { ...DEFAULT_RULE, calendar: 'gregorian' } });
    expect(dates.map((d) => d.date)).toEqual(['2021-02-28', '2022-02-28', '2023-02-28', '2024-02-29', '2025-02-28']);
  });
});
