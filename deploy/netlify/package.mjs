#!/usr/bin/env node
/**
 * Makes a folder Netlify can build and run Amara from: the website, the API
 * as a function, the tables and starting data as Netlify Database migrations,
 * and photos in Netlify Blobs. See deploy/netlify/README.md.
 *
 *   node deploy/netlify/package.mjs --url https://raavanaa.org/temp/amara
 *
 * --url    the public address; its path (here /temp/amara) is where the site is served
 * --index  let search engines index the site (left out, they are asked not to)
 * --out    the folder to make, .netlify-site by default (replaced each time)
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const WEB = path.join(ROOT, 'apps/web');
const API = path.join(ROOT, 'apps/api');
const THITHI = path.join(ROOT, 'packages/thithi');
/** API packages only the seed script uses. */
const SEED_ONLY = ['all-the-cities'];
/** Pinned so that local builds and Netlify's use the same adapter (see netlify.toml). */
const NEXT_ADAPTER = { '@netlify/plugin-nextjs': '5.16.4' };
/**
 * Packages left out of the API bundle: the native ones (installed, and traced
 * by Netlify), the S3 client (loaded only when photos are on S3) and optional
 * packages that Nest and pg look for but Amara does not use.
 */
const API_EXTERNAL = [
  'sharp',
  '@node-rs/argon2',
  '@aws-sdk/*',
  'pg-native',
  'class-validator',
  'class-transformer',
  '@nestjs/microservices',
  '@nestjs/microservices/*',
  '@nestjs/websockets',
  '@nestjs/websockets/*',
];

const { values } = parseArgs({
  options: {
    url: { type: 'string' },
    index: { type: 'boolean', default: false },
    out: { type: 'string', default: '.netlify-site' },
  },
});
if (!values.url) {
  console.error('Usage: node deploy/netlify/package.mjs --url https://raavanaa.org/temp/amara [--index] [--out .netlify-site]');
  process.exit(1);
}
const url = new URL(values.url);
const basePath = url.pathname.replace(/\/+$/, '');
const appUrl = `${url.origin}${basePath}`;
const out = path.resolve(ROOT, values.out);
const fill = (text) =>
  text.replaceAll('__BASE_PATH__', basePath).replaceAll('__APP_URL__', appUrl).replaceAll('__NOINDEX__', String(!values.index));
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const run = (command, args, cwd = ROOT) => execFileSync(command, args, { cwd, stdio: 'inherit' });

console.log(`Packaging Amara for ${appUrl} into ${path.relative(ROOT, out)}/`);
run('pnpm', ['--filter', '@amara/thithi', '--filter', '@amara/api', 'build']);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// The website, without what its build and install make.
const webSkip = ['node_modules', '.next', 'public/vendor', 'next-env.d.ts', 'tsconfig.tsbuildinfo', 'AGENTS.md'];
cpSync(WEB, out, {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(WEB, src);
    return !webSkip.includes(rel) && !path.basename(src).startsWith('.env');
  },
});

// The thithi package, built.
const thithi = readJson(path.join(THITHI, 'package.json'));
mkdirSync(path.join(out, 'vendor/thithi'), { recursive: true });
cpSync(path.join(THITHI, 'dist'), path.join(out, 'vendor/thithi/dist'), { recursive: true });
const { name, version, type, main, types, exports, dependencies } = thithi;
writeFileSync(path.join(out, 'vendor/thithi/package.json'), `${JSON.stringify({ name, version, private: true, type, main, types, exports, dependencies }, null, 2)}\n`);

// The API's Netlify entry as one ES module with its packages inside. Netlify's
// functions run on AWS Lambda, which turns off require() of ES modules and
// module syntax detection; Nest 12 and some packages around it need those when
// loaded from node_modules, but not once bundled.
await build({
  entryPoints: [path.join(API, 'dist/netlify/handler.js')],
  outfile: path.join(out, 'api/server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  keepNames: true,
  external: API_EXTERNAL,
  // CommonJS code inside the bundle still requires Node's built-ins and the external packages.
  banner: { js: "import { createRequire as __amaraCreateRequire } from 'node:module';\nconst require = __amaraCreateRequire(import.meta.url);" },
  logLevel: 'error',
});

// Functions, the password check and the Netlify settings.
for (const dir of ['functions', 'edge-functions']) {
  mkdirSync(path.join(out, 'netlify', dir), { recursive: true });
  for (const file of readdirSync(path.join(HERE, dir))) {
    writeFileSync(path.join(out, 'netlify', dir, file), fill(readFileSync(path.join(HERE, dir, file), 'utf8')));
  }
}
writeFileSync(path.join(out, 'netlify.toml'), fill(readFileSync(path.join(HERE, 'netlify.toml'), 'utf8')));

// Migrations: the API's tables (named by when Drizzle made them), then the starting data.
const migrations = path.join(out, 'netlify/database/migrations');
mkdirSync(migrations, { recursive: true });
const stamp = (ms) => new Date(ms).toISOString().replace(/\D/g, '').slice(0, 14);
const names = [];
for (const entry of readJson(path.join(API, 'drizzle/meta/_journal.json')).entries) {
  const file = `${stamp(entry.when)}_${entry.tag.replace(/^\d+_/, '')}.sql`;
  writeFileSync(path.join(migrations, file), readFileSync(path.join(API, 'drizzle', `${entry.tag}.sql`)));
  names.push(file);
}
const lastTable = names.at(-1);
for (const file of readdirSync(path.join(HERE, 'seed')).filter((f) => f.endsWith('.sql.gz')).sort()) {
  const sql = file.replace(/\.gz$/, '');
  if (sql < lastTable) throw new Error(`${sql} would run before the tables it fills (${lastTable})`);
  writeFileSync(path.join(migrations, sql), gunzipSync(readFileSync(path.join(HERE, 'seed', file))));
  names.push(sql);
}
if (new Set(names.map((n) => n.split('_')[0])).size !== names.length || names.some((n) => !/^\d{14}_[a-z0-9_-]+\.sql$/.test(n))) {
  throw new Error(`Migration names must have unique 14-digit prefixes: ${names.join(', ')}`);
}

// One package.json for the website and the API.
const web = readJson(path.join(WEB, 'package.json'));
const api = readJson(path.join(API, 'package.json'));
const dependencies_ = { ...thithi.dependencies, '@amara/thithi': 'file:./vendor/thithi' };
for (const [dep, range] of Object.entries({ ...web.dependencies, ...api.dependencies })) {
  if (dep === '@amara/thithi' || SEED_ONLY.includes(dep)) continue;
  const other = web.dependencies[dep] ?? api.dependencies[dep];
  if (dependencies_[dep] && dependencies_[dep] !== range) throw new Error(`${dep}: ${dependencies_[dep]} and ${range}`);
  if (other !== range) throw new Error(`${dep}: ${other} and ${range}`);
  dependencies_[dep] = range;
}
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const pkg = {
  name: 'amara-netlify',
  private: true,
  description: 'Amara as packaged for Netlify by deploy/netlify/package.mjs. Change the source and package again rather than editing this.',
  type: 'module',
  engines: { node: '>=22.12' },
  scripts: { build: web.scripts.build, postinstall: web.scripts.postinstall },
  dependencies: sorted(dependencies_),
  devDependencies: sorted({ ...web.devDependencies, ...NEXT_ADAPTER }),
};
writeFileSync(path.join(out, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], out);

console.log(`\nReady: ${path.relative(ROOT, out)}/ (${names.length} migrations). Deploy it as deploy/netlify/README.md describes.`);
