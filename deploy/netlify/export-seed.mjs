#!/usr/bin/env node
/**
 * Turns a freshly seeded database into Netlify Database migrations, so a
 * Netlify site starts with the places, temples, poojas and (with --demo) the
 * sample memorials.
 *
 *   node deploy/netlify/export-seed.mjs postgres://amara:amara@localhost:5432/amara_export
 *
 * Seed the database first (pnpm db:migrate, then pnpm db:seed --demo). The
 * files are written once to deploy/netlify/seed/ and must never change after
 * a site has applied them, so the script refuses to overwrite them.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const SEED_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seed');
/** Insert statements per places file, 500 rows each. */
const PLACES_STATEMENTS_PER_FILE = 25;
/** Reference data every site needs; everything else is the sample memorials. */
const REFERENCE_TABLES = ['temples', 'pooja_packages'];

const databaseUrl = process.argv[2];
if (!databaseUrl) {
  console.error('Usage: node deploy/netlify/export-seed.mjs <database-url>');
  process.exit(1);
}
if (existsSync(SEED_DIR) && readdirSync(SEED_DIR).some((f) => f.endsWith('.sql.gz'))) {
  console.error(`${SEED_DIR} already has seed migrations. Sites that applied them would reject changed files, so remove them yourself if you really mean to start over.`);
  process.exit(1);
}

const dump = execFileSync(
  'pg_dump',
  [
    '--data-only',
    '--inserts',
    '--rows-per-insert=500',
    '--no-owner',
    '--no-privileges',
    '--exclude-table=public.spatial_ref_sys',
    '--exclude-schema=drizzle',
    '--exclude-table-data=public.audit_log',
    databaseUrl,
  ],
  { maxBuffer: 1 << 30, encoding: 'utf8' },
);

/**
 * Statements by table, in pg_dump's order, without its session settings
 * (which would otherwise carry over into later migrations). A statement runs
 * until a line ends with ";", so text with line breaks stays whole.
 */
const tables = new Map();
let statements = null;
let open = false;
for (const line of dump.split('\n')) {
  if (open) {
    statements[statements.length - 1] += `\n${line}`;
    open = !line.endsWith(';');
    continue;
  }
  const header = /^-- Data for Name: (\w+); Type: TABLE DATA/.exec(line);
  if (header) {
    statements = [];
    tables.set(header[1], statements);
  } else if (statements && (line.startsWith('INSERT INTO ') || line.startsWith('SELECT pg_catalog.setval('))) {
    statements.push(line);
    open = !line.endsWith(';');
  }
}
for (const [name, list] of tables) if (list.length === 0) tables.delete(name);

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
let sequence = 0;
const files = [];
function add(slug, comment, statements) {
  const name = `${stamp}${String(sequence++).padStart(2, '0')}_${slug}.sql`;
  files.push([name, `-- ${comment}\n\n${statements.join('\n\n')}\n`]);
}

const places = tables.get('places') ?? [];
tables.delete('places');
for (let i = 0; i < places.length; i += PLACES_STATEMENTS_PER_FILE) {
  const part = i / PLACES_STATEMENTS_PER_FILE + 1;
  add(`places_${String(part).padStart(2, '0')}`, `Towns and cities from GeoNames (CC BY 4.0) and Amara's own list of Tamil places, part ${part}.`, places.slice(i, i + PLACES_STATEMENTS_PER_FILE));
}
const reference = REFERENCE_TABLES.flatMap((t) => tables.get(t) ?? []);
for (const t of REFERENCE_TABLES) tables.delete(t);
if (reference.length) add('temples_and_poojas', 'Listed temples and the poojas families can book. Placeholders until confirmed with each temple.', reference);
const samples = [...tables.values()].flat();
if (samples.length) add('sample_memorials', 'Sample memorials and their family account. All fictional, marked as samples on the site.', samples);

mkdirSync(SEED_DIR, { recursive: true });
for (const [name, sql] of files) {
  writeFileSync(path.join(SEED_DIR, `${name}.gz`), gzipSync(sql, { level: 9 }));
  console.log(`${name}  ${(sql.length / 1e6).toFixed(1)} MB`);
}
