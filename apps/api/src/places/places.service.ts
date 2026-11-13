import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import tzLookup from '@photostructure/tz-lookup';
import { inArray, sql } from 'drizzle-orm';
import { InjectDb, type Db } from '../db/db.module.js';
import { point } from '../db/geo.js';
import { places } from '../db/schema.js';
import { countryName } from '../common/countries.js';
import { normalizeText } from '../common/names.js';

export interface PlaceView {
  id: string;
  name: string;
  region: string | null;
  countryCode: string;
  countryName: string;
  label: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

export function toPlaceView(row: typeof places.$inferSelect): PlaceView {
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    countryCode: row.countryCode,
    countryName: row.countryName,
    label: [row.name, row.region, row.countryName].filter(Boolean).join(', '),
    latitude: row.location.y,
    longitude: row.location.x,
    timeZone: row.timeZone,
  };
}

@Injectable()
export class PlacesService {
  constructor(@InjectDb() private readonly db: Db) {}

  /** Typo-tolerant search: "jafna", "Toronto, Canada", "Point Pedro", "Madras". */
  async search(query: string, limit = 8): Promise<PlaceView[]> {
    const [namePart = '', countryPart] = query.split(',').map((s) => normalizeText(s));
    if (namePart.length < 2) return [];
    const countryFilter = countryPart
      ? sql`AND (lower(${places.countryName}) LIKE ${countryPart + '%'} OR lower(${places.countryCode}) = ${countryPart})`
      : sql``;
    const rows = await this.db
      .select()
      .from(places)
      .where(
        sql`(${places.asciiName} % ${namePart} OR ${places.asciiName} LIKE ${namePart + '%'} OR ${namePart} <% ${places.altNames}) ${countryFilter}`,
      )
      .orderBy(
        sql`(${places.asciiName} = ${namePart} OR coalesce('|' || ${places.altNames} || '|' LIKE ${'%|' + namePart + '|%'}, false)) DESC`,
        sql`(${places.asciiName} LIKE ${namePart + '%'} OR coalesce('|' || ${places.altNames} LIKE ${'%|' + namePart + '%'}, false)) DESC`,
        sql`greatest(similarity(${places.asciiName}, ${namePart}), coalesce(word_similarity(${namePart}, ${places.altNames}), 0)) DESC`,
        sql`${places.population} DESC NULLS LAST`,
      )
      .limit(limit);
    return rows.map(toPlaceView);
  }

  async get(id: string): Promise<PlaceView> {
    const row = await this.db.query.places.findFirst({ where: (p, { eq }) => eq(p.id, id) });
    if (!row) throw new NotFoundException('Place not found');
    return toPlaceView(row);
  }

  async getMany(ids: (string | null | undefined)[]): Promise<Map<string, PlaceView>> {
    const wanted = [...new Set(ids.filter((v): v is string => Boolean(v)))];
    if (wanted.length === 0) return new Map();
    const rows = await this.db.select().from(places).where(inArray(places.id, wanted));
    return new Map(rows.map((r) => [r.id, toPlaceView(r)]));
  }

  /** Adds a place the gazetteer does not know, such as a home village, pinned on the map. */
  async create(
    input: { name: string; countryCode: string; latitude: number; longitude: number; region?: string; kind?: 'city' | 'town' | 'village' | 'locality' },
    userId: string,
  ): Promise<PlaceView> {
    let timeZone: string;
    try {
      timeZone = tzLookup(input.latitude, input.longitude);
    } catch {
      throw new BadRequestException('That point is not on land in a known time zone');
    }
    const [row] = await this.db
      .insert(places)
      .values({
        name: input.name.trim(),
        asciiName: normalizeText(input.name),
        kind: input.kind ?? 'village',
        region: input.region?.trim() || null,
        countryCode: input.countryCode.toUpperCase(),
        countryName: countryName(input.countryCode),
        location: point(input.longitude, input.latitude),
        timeZone,
        source: 'user',
        createdByUserId: userId,
      })
      .returning();
    return toPlaceView(row!);
  }
}
