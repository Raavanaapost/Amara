/**
 * Astronomy primitives: thithi, nakshatram, sidereal Sun, sankramanam
 * (the Sun entering a new sign) and sunrise/sunset for a place.
 *
 * Positions come from astronomy-engine (MIT). Sidereal longitudes use the
 * Lahiri (Chitrapaksha) ayanamsa, the standard for Indian panchangams.
 * This is the modern "Thirukanitha" style of calculation; traditional Vakya
 * panchangams can differ from it by a few hours.
 */
import {
  Body,
  EclipticGeoMoon,
  MoonPhase,
  Observer,
  SearchMoonPhase,
  SearchRiseSet,
  SearchSunLongitude,
  SunPosition,
} from 'astronomy-engine';
import { addDays, civilDateOf, DAY_MS, HOUR_MS, zonedToUtc, type CivilDate } from './time.js';

export interface Place {
  latitude: number;
  longitude: number;
  /** IANA time zone, e.g. "Asia/Colombo" or "America/Toronto". */
  timeZone: string;
}

export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

// ---------------------------------------------------------------------------
// Ayanamsa and sidereal positions

const J2000 = 2451545.0;
/**
 * Lahiri reference epoch (1956 March 21) and the mean ayanamsa used at it.
 *
 * Panchangams that use Lahiri differ by some seconds of arc in how they
 * apply it. This value, together with subtracting the mean ayanamsa from the
 * apparent (true equinox) longitude, reproduces the sankramanam times published
 * by Drik Panchang to within about a minute for 2023 to 2026, which is what
 * most families will compare against.
 */
const LAHIRI_EPOCH_JD = 2435553.5;
const LAHIRI_EPOCH_VALUE = 23.245524743 + 21.1 / 3600;

function julianDay(instant: Date): number {
  return instant.getTime() / DAY_MS + 2440587.5;
}

/** IAU 2006 general precession in longitude, arcseconds, T in Julian centuries from J2000. */
function generalPrecession(T: number): number {
  return 5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T * T * T;
}

/** Lahiri (Chitrapaksha) ayanamsa in degrees. */
export function lahiriAyanamsa(instant: Date): number {
  const T = (julianDay(instant) - J2000) / 36525;
  const T0 = (LAHIRI_EPOCH_JD - J2000) / 36525;
  return LAHIRI_EPOCH_VALUE + (generalPrecession(T) - generalPrecession(T0)) / 3600;
}

export function siderealSunLongitude(instant: Date): number {
  return norm360(SunPosition(instant).elon - lahiriAyanamsa(instant));
}

export function siderealMoonLongitude(instant: Date): number {
  return norm360(EclipticGeoMoon(instant).lon - lahiriAyanamsa(instant));
}

/** Sign (rasi) of the Sun, 0 = Mesham ... 11 = Meenam. Equals the Tamil month index. */
export function sunRasiAt(instant: Date): number {
  return Math.floor(siderealSunLongitude(instant) / 30) % 12;
}

/** Nakshatram of the Moon, 1 = Ashwini ... 27 = Revathi. */
export function nakshatramAt(instant: Date): number {
  return (Math.floor(siderealMoonLongitude(instant) / (360 / 27)) % 27) + 1;
}

// ---------------------------------------------------------------------------
// Thithi

/** Thithi at an instant, 1..30. 1..15 waxing (valarpirai), 16..30 waning (theipirai). */
export function thithiAt(instant: Date): number {
  return (Math.floor(MoonPhase(instant) / 12) % 30) + 1;
}

export interface ThithiSpan {
  thithi: number;
  start: Date;
  end: Date;
}

function searchPhase(targetLon: number, from: Date, limitDays: number): Date {
  const t = SearchMoonPhase(targetLon, from, limitDays);
  if (!t) throw new Error(`Moon phase ${targetLon} not found within ${limitDays} days of ${from.toISOString()}`);
  return t.date;
}

/** The thithi running at an instant, with its start and end. */
export function thithiSpanAt(instant: Date): ThithiSpan {
  const thithi = thithiAt(instant);
  const start = searchPhase((thithi - 1) * 12, instant, -2);
  const end = searchPhase((thithi * 12) % 360, instant, 2);
  return { thithi, start, end };
}

/** Every occurrence of a thithi that overlaps [from, to]. */
export function thithiOccurrences(thithi: number, from: Date, to: Date): ThithiSpan[] {
  const spans: ThithiSpan[] = [];
  let cursor = new Date(from.getTime() - 2 * DAY_MS);
  for (;;) {
    const s = SearchMoonPhase((thithi - 1) * 12, cursor, 32);
    if (!s || s.date.getTime() > to.getTime()) break;
    const end = searchPhase((thithi * 12) % 360, s.date, 2);
    if (end.getTime() >= from.getTime()) spans.push({ thithi, start: s.date, end });
    cursor = new Date(s.date.getTime() + DAY_MS);
  }
  return spans;
}

// ---------------------------------------------------------------------------
// Sankramanam: the Sun entering a sidereal sign

/** Approximate mean daily motion of the Sun, degrees. */
const SUN_DAILY_MOTION = 0.9856;

function searchSiderealSun(targetSidereal: number, estimate: Date): Date {
  let ayanamsa = lahiriAyanamsa(estimate);
  let found = estimate;
  for (let i = 0; i < 4; i++) {
    const start = new Date(found.getTime() - 4 * DAY_MS);
    const t = SearchSunLongitude(norm360(targetSidereal + ayanamsa), start, 8);
    if (!t) throw new Error(`Sun longitude ${targetSidereal} not found near ${estimate.toISOString()}`);
    found = t.date;
    const next = lahiriAyanamsa(found);
    if (Math.abs(next - ayanamsa) < 1e-8) break;
    ayanamsa = next;
  }
  return found;
}

/** When the Sun next enters sign `rasi` after `after`. */
export function nextSankramanam(rasi: number, after: Date): Date {
  const delta = norm360(rasi * 30 - siderealSunLongitude(after)) || 360;
  const estimate = new Date(after.getTime() + (delta / SUN_DAILY_MOTION) * DAY_MS);
  const found = searchSiderealSun(rasi * 30, estimate);
  if (found.getTime() <= after.getTime()) {
    return searchSiderealSun(rasi * 30, new Date(estimate.getTime() + 365.25 * DAY_MS));
  }
  return found;
}

/** When the Sun last entered sign `rasi` at or before `before`. */
export function previousSankramanam(rasi: number, before: Date): Date {
  const delta = norm360(siderealSunLongitude(before) - rasi * 30);
  const estimate = new Date(before.getTime() - (delta / SUN_DAILY_MOTION) * DAY_MS);
  const found = searchSiderealSun(rasi * 30, estimate);
  if (found.getTime() > before.getTime()) {
    return searchSiderealSun(rasi * 30, new Date(estimate.getTime() - 365.25 * DAY_MS));
  }
  return found;
}

// ---------------------------------------------------------------------------
// Days at a place

export interface DayInfo {
  date: CivilDate;
  sunrise: Date;
  sunset: Date;
  /** True when the Sun does not rise or set that day (far north or south) and 6:00/18:00 were used. */
  approximated: boolean;
}

const dayCache = new Map<string, DayInfo>();

export function dayInfo(date: CivilDate, place: Place): DayInfo {
  const key = `${date}|${place.latitude.toFixed(4)}|${place.longitude.toFixed(4)}|${place.timeZone}`;
  const cached = dayCache.get(key);
  if (cached) return cached;

  const midnight = zonedToUtc(date, '00:00', place.timeZone);
  const observer = new Observer(place.latitude, place.longitude, 0);
  const rise = SearchRiseSet(Body.Sun, observer, +1, midnight, 1);
  const set = rise ? SearchRiseSet(Body.Sun, observer, -1, rise.date, 1) : null;
  const info: DayInfo =
    rise && set
      ? { date, sunrise: rise.date, sunset: set.date, approximated: false }
      : {
          date,
          sunrise: zonedToUtc(date, '06:00', place.timeZone),
          sunset: zonedToUtc(date, '18:00', place.timeZone),
          approximated: true,
        };
  if (dayCache.size > 50_000) dayCache.clear();
  dayCache.set(key, info);
  return info;
}

/**
 * Aparahna: the fourth of five equal parts of the daytime, the afternoon
 * period in which shraddha rites are traditionally done.
 */
export function aparahnaOf(date: CivilDate, place: Place): { start: Date; end: Date } {
  const { sunrise, sunset } = dayInfo(date, place);
  const part = (sunset.getTime() - sunrise.getTime()) / 5;
  return {
    start: new Date(sunrise.getTime() + 3 * part),
    end: new Date(sunrise.getTime() + 4 * part),
  };
}

/**
 * The traditional (sunrise to sunrise) day an instant belongs to: before
 * local sunrise it still counts as the previous day.
 */
export function hinduDayOf(instant: Date, place: Place): CivilDate {
  const civil = civilDateOf(instant, place.timeZone);
  return instant.getTime() < dayInfo(civil, place).sunrise.getTime() ? addDays(civil, -1) : civil;
}

export function overlapMs(a: { start: Date; end: Date }, b: { start: Date; end: Date }): number {
  return Math.max(0, Math.min(a.end.getTime(), b.end.getTime()) - Math.max(a.start.getTime(), b.start.getTime()));
}

export { HOUR_MS };
