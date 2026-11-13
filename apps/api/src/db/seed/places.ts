import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import tzLookup from '@photostructure/tz-lookup';
import { and, eq, sql } from 'drizzle-orm';
import type { PgInsertValue } from 'drizzle-orm/pg-core';
import { countryName } from '../../common/countries.js';
import { normalizeText } from '../../common/names.js';
import type { Db } from '../db.module.js';
import { point } from '../geo.js';
import { places } from '../schema.js';
import { ALIASES, EXTRA_PLACES, RENAMES } from './places-extra.js';

/** One entry of the all-the-cities package (GeoNames cities of 1,000+ people). */
interface GeoNamesCity {
  cityId: number;
  name: string;
  country: string;
  featureCode: string;
  adminCode: string;
  population: number;
  loc: { coordinates: [number, number] };
}

const require = createRequire(import.meta.url);
const DATA_DIR = path.resolve(import.meta.dirname, '../../../data');
const BATCH_SIZE = 1000;

/** Indian and Sri Lankan names are written without diacritics in everyday English: Nagercoil, not Nāgercoil. */
const PLAIN_LETTER_COUNTRIES = new Set(['IN', 'LK']);

function plainLetters(name: string): string {
  return name.normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC');
}

function kindOf(city: GeoNamesCity): 'city' | 'town' | 'village' | 'locality' {
  if (city.featureCode === 'PPLX') return 'locality';
  if (city.featureCode === 'PPLC' || city.featureCode === 'PPLA' || city.population >= 100_000) return 'city';
  return city.population >= 10_000 ? 'town' : 'village';
}

function timeZoneAt(latitude: number, longitude: number): string | null {
  try {
    return tzLookup(latitude, longitude);
  } catch {
    return null;
  }
}

function altNames(names: string[] | undefined): string | null {
  const list = (names ?? []).map(normalizeText).filter(Boolean);
  return list.length > 0 ? list.join('|') : null;
}

type Log = (message: string) => void;

/** Loads the GeoNames cities once; later runs leave them alone. */
async function loadGeoNames(db: Db, log: Log): Promise<void> {
  const loaded = await db.$count(places, eq(places.source, 'geonames'));
  if (loaded > 0) {
    log(`Places: ${loaded.toLocaleString('en')} GeoNames cities already loaded`);
    return;
  }
  const regions = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'geonames-admin1.json'), 'utf8')) as Record<string, string>;
  const cities = require('all-the-cities') as GeoNamesCity[];
  let inserted = 0;
  for (let i = 0; i < cities.length; i += BATCH_SIZE) {
    const rows: PgInsertValue<typeof places>[] = [];
    for (const city of cities.slice(i, i + BATCH_SIZE)) {
      const [longitude, latitude] = city.loc.coordinates;
      const timeZone = timeZoneAt(latitude, longitude);
      if (!timeZone) continue;
      let name = RENAMES[`${city.country}:${city.name}`] ?? city.name;
      if (PLAIN_LETTER_COUNTRIES.has(city.country)) name = plainLetters(name);
      rows.push({
        name,
        asciiName: normalizeText(name),
        kind: kindOf(city),
        region: regions[`${city.country}.${city.adminCode}`] ?? null,
        countryCode: city.country,
        countryName: countryName(city.country),
        location: point(longitude, latitude),
        timeZone,
        population: city.population || null,
        source: 'geonames',
        sourceId: String(city.cityId),
      });
    }
    const result = await db.insert(places).values(rows).onConflictDoNothing().returning({ id: places.id });
    inserted += result.length;
    if ((i / BATCH_SIZE) % 20 === 0) log(`Places: ${inserted.toLocaleString('en')} of ${cities.length.toLocaleString('en')} cities…`);
  }
  log(`Places: loaded ${inserted.toLocaleString('en')} GeoNames cities`);
}

/** Adds the towns and villages GeoNames lacks, unless one with the same name is already within 20 km. */
async function addExtraPlaces(db: Db, log: Log): Promise<void> {
  let added = 0;
  for (const extra of EXTRA_PLACES) {
    const asciiName = normalizeText(extra.name);
    const location = point(extra.longitude, extra.latitude);
    const [near] = await db
      .select({ id: places.id })
      .from(places)
      .where(
        and(
          eq(places.countryCode, extra.countryCode),
          eq(places.asciiName, asciiName),
          sql`ST_DWithin(${places.location}::geography, ${location}::geography, 20000)`,
        ),
      )
      .limit(1);
    if (near) {
      if (extra.alt) await db.update(places).set({ altNames: altNames(extra.alt) }).where(eq(places.id, near.id));
      continue;
    }
    const timeZone = timeZoneAt(extra.latitude, extra.longitude);
    if (!timeZone) throw new Error(`No time zone for ${extra.name}`);
    const result = await db
      .insert(places)
      .values({
        name: extra.name,
        asciiName,
        altNames: altNames(extra.alt),
        kind: 'town',
        region: extra.region ?? null,
        countryCode: extra.countryCode,
        countryName: countryName(extra.countryCode),
        location,
        timeZone,
        source: 'amara',
        sourceId: `${extra.countryCode}:${asciiName}`,
      })
      .onConflictDoNothing()
      .returning({ id: places.id });
    added += result.length;
  }
  log(`Places: ${added} towns and villages added from Amara's own list`);
}

/** Gives the most populous place of each name its old and Tamil names. */
async function applyAliases(db: Db, log: Log): Promise<void> {
  const missing: string[] = [];
  for (const [key, names] of Object.entries(ALIASES)) {
    const [countryCode, name] = key.split(':') as [string, string];
    const updated = await db
      .update(places)
      .set({ altNames: altNames(names) })
      .where(
        sql`${places.id} = (
          SELECT id FROM places
          WHERE country_code = ${countryCode} AND ascii_name = ${normalizeText(name)}
          ORDER BY population DESC NULLS LAST
          LIMIT 1
        )`,
      )
      .returning({ id: places.id });
    if (updated.length === 0) missing.push(key);
  }
  if (missing.length > 0) log(`Places: no place found for aliases ${missing.join(', ')}`);
}

export async function seedPlaces(db: Db, log: Log): Promise<void> {
  await loadGeoNames(db, log);
  await addExtraPlaces(db, log);
  await applyAliases(db, log);
}

/** The most populous place with this name in a country. */
export async function findPlace(db: Db, name: string, countryCode: string): Promise<string | null> {
  const [row] = await db
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.countryCode, countryCode), eq(places.asciiName, normalizeText(name))))
    .orderBy(sql`${places.population} DESC NULLS LAST`)
    .limit(1);
  return row?.id ?? null;
}
