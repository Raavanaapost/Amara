/**
 * Loads reference data: places, temples and pooja packages. Safe to run again.
 *   pnpm --filter @amara/api db:seed           reference data
 *   pnpm --filter @amara/api db:seed --demo    plus the fictional sample memorials (development only)
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { loadEnv } from '../../config/env.js';
import * as schema from '../schema.js';
import { seedPackages, seedTemples } from './catalog.js';
import { seedPlaces } from './places.js';

const env = loadEnv();
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 });
const db = drizzle({ client: pool, schema });
const log = (message: string): void => console.log(message);

try {
  await seedPlaces(db, log);
  await seedTemples(db, log);
  await seedPackages(db, log);
} finally {
  await pool.end();
}

if (process.argv.includes('--demo')) {
  const { seedDemo } = await import('./demo.js');
  await seedDemo(log);
}
