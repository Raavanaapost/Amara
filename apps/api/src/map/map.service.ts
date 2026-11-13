import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { InjectDb, type Db } from '../db/db.module.js';

export interface PlaceCount {
  id: string;
  name: string;
  countryCode: string;
  countryName: string;
  longitude: number;
  latitude: number;
  count: number;
}

export interface CountryCount {
  countryCode: string;
  countryName: string;
  longitude: number;
  latitude: number;
  count: number;
}

const CACHE_MS = 60_000;

/** Counts of public memorials by city and by country for the world map. */
@Injectable()
export class MapService {
  private cache?: { at: number; value: Awaited<ReturnType<MapService['compute']>> };

  constructor(@InjectDb() private readonly db: Db) {}

  async summary() {
    if (!this.cache || Date.now() - this.cache.at > CACHE_MS) {
      this.cache = { at: Date.now(), value: await this.compute() };
    }
    return this.cache.value;
  }

  invalidate(): void {
    this.cache = undefined;
  }

  private async compute() {
    const placeRows = await this.db.execute<{
      id: string;
      name: string;
      country_code: string;
      country_name: string;
      lng: number;
      lat: number;
      n: string;
    }>(sql`
      SELECT pl.id, pl.name, pl.country_code, pl.country_name,
             ST_X(pl.location) AS lng, ST_Y(pl.location) AS lat, count(*) AS n
      FROM persons p
      JOIN places pl ON pl.id = p.death_place_id
      WHERE p.status = 'published' AND p.visibility = 'public'
      GROUP BY pl.id
      ORDER BY n DESC`);
    const countryRows = await this.db.execute<{
      country_code: string;
      country_name: string;
      lng: number;
      lat: number;
      n: string;
    }>(sql`
      SELECT pl.country_code, pl.country_name,
             ST_X(ST_Centroid(ST_Collect(pl.location))) AS lng,
             ST_Y(ST_Centroid(ST_Collect(pl.location))) AS lat,
             count(*) AS n
      FROM persons p
      JOIN places pl ON pl.id = p.death_place_id
      WHERE p.status = 'published' AND p.visibility = 'public'
      GROUP BY pl.country_code, pl.country_name
      ORDER BY n DESC`);
    const places: PlaceCount[] = placeRows.rows.map((r) => ({
      id: r.id,
      name: r.name,
      countryCode: r.country_code,
      countryName: r.country_name,
      longitude: Number(r.lng),
      latitude: Number(r.lat),
      count: Number(r.n),
    }));
    const countries: CountryCount[] = countryRows.rows.map((r) => ({
      countryCode: r.country_code,
      countryName: r.country_name,
      longitude: Number(r.lng),
      latitude: Number(r.lat),
      count: Number(r.n),
    }));
    return {
      total: places.reduce((sum, p) => sum + p.count, 0),
      countries,
      places: {
        type: 'FeatureCollection' as const,
        features: places.map((p) => ({
          type: 'Feature' as const,
          id: p.id,
          geometry: { type: 'Point' as const, coordinates: [p.longitude, p.latitude] },
          properties: { id: p.id, name: p.name, countryName: p.countryName, count: p.count },
        })),
      },
    };
  }
}
