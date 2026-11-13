/**
 * Applies the SQL migrations in ./drizzle. Run before starting the API:
 *   pnpm --filter @amara/api db:migrate
 */
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { loadEnv } from '../config/env.js';

const env = loadEnv();
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 1 });
const migrationsFolder = path.resolve(import.meta.dirname, '../../drizzle');

try {
  await migrate(drizzle({ client: pool }), { migrationsFolder });
  console.log(`Migrations applied from ${migrationsFolder}`);
} finally {
  await pool.end();
}
