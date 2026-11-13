import { sql, type SQL } from 'drizzle-orm';

/** A WGS84 point for insert/update values (Drizzle's own encoding omits the SRID). */
export function point(longitude: number, latitude: number): SQL {
  return sql`ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`;
}
