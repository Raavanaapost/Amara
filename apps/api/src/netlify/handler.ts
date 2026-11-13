/**
 * Runs the API inside a Netlify Function. The Nest app is created once per
 * function instance and each request is passed to its Express handler.
 */
import type { RequestListener } from 'node:http';
import { getConnectionString } from '@netlify/database';
import type { LogLevel } from '@nestjs/common';
import inject from 'light-my-request';
import { createApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { RemindersService } from '../reminders/reminders.service.js';

const LOG_LEVELS: LogLevel[] = ['error', 'warn', 'log'];
/** Netlify returns at most 6 MB from a function in one piece, so larger replies are streamed. */
const STREAM_ABOVE_BYTES = 4 * 1024 * 1024;

/** Where the site is served. */
export interface SiteOptions {
  /** Path the site is under, such as /temp/amara, or '' at the root. */
  basePath: string;
  /** Public address, such as https://raavanaa.org/temp/amara, when it differs from the Netlify project's own. */
  appUrl?: string;
}

/** The parts of Netlify's function context that the API uses. */
export interface NetlifyContext {
  ip?: string;
  site: { url?: string };
}

/**
 * Settings for running on Netlify, where the database, photo storage and
 * address come from the platform. Secrets (JWT_SECRET, ENCRYPTION_KEY) are
 * set in the Netlify project; anything set there wins over these.
 */
function configure({ basePath, appUrl }: SiteOptions, siteUrl: string | undefined): void {
  const env = process.env;
  env.NODE_ENV ||= 'production';
  env.BASE_PATH ||= basePath;
  if (appUrl || siteUrl) env.APP_URL ||= appUrl || `${siteUrl}${basePath}`;
  env.DATABASE_URL ||= getConnectionString();
  env.DB_POOL_MAX ||= '3';
  env.STORAGE_DRIVER ||= 'blobs';
  env.COOKIE_SECURE ||= 'true';
  // Netlify runs the daily reminders as a scheduled function instead.
  env.REMINDERS_ENABLED ||= 'false';
}

let ready: Promise<{ listener: RequestListener; basePath: string }> | undefined;

async function start() {
  const env = loadEnv();
  const app = await createApp({ logger: LOG_LEVELS });
  await app.init();
  return { listener: app.getHttpAdapter().getInstance() as RequestListener, basePath: env.BASE_PATH };
}

/** The API's own path for a request that reached the function under the site's base path. */
function apiPath(pathname: string, basePath: string): string {
  if (basePath && pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length);
  const fn = /^\/\.netlify\/functions\/[\w-]+(\/.*)?$/.exec(pathname);
  if (fn) return `/api${fn[1] ?? ''}`;
  return pathname;
}

const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-length']);

async function handle(request: Request, clientIp?: string): Promise<Response> {
  const { listener, basePath } = await (ready ??= start());
  const url = new URL(request.url);
  const headers: Record<string, string> = {};
  request.headers.forEach((value, name) => {
    if (!HOP_BY_HOP.has(name)) headers[name] = value;
  });
  if (clientIp) headers['x-forwarded-for'] = clientIp;
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const reply = await inject(listener, {
    method: request.method as 'GET',
    url: `${apiPath(url.pathname, basePath)}${url.search}`,
    headers,
    remoteAddress: clientIp,
    ...(hasBody ? { payload: Buffer.from(await request.arrayBuffer()) } : {}),
  });

  const out = new Headers();
  for (const [name, value] of Object.entries(reply.headers)) {
    if (value === undefined || HOP_BY_HOP.has(name)) continue;
    for (const v of Array.isArray(value) ? value : [String(value)]) out.append(name, v);
  }
  const empty = reply.statusCode === 204 || reply.statusCode === 304 || request.method === 'HEAD';
  const payload = new Uint8Array(reply.rawPayload);
  const body = empty ? null : payload.length > STREAM_ABOVE_BYTES ? new Blob([payload]).stream() : payload;
  return new Response(body, { status: reply.statusCode, headers: out });
}

/** The API function: every request under the base path's /api. */
export function apiFunction(site: SiteOptions) {
  return (request: Request, context: NetlifyContext): Promise<Response> => {
    configure(site, context.site.url);
    return handle(request, context.ip);
  };
}

/** The scheduled function that sends the day's reminders. */
export function remindersFunction(site: SiteOptions) {
  return async (_request: Request, context: NetlifyContext): Promise<void> => {
    configure(site, context.site.url);
    const app = await createApp({ logger: LOG_LEVELS });
    try {
      await app.init();
      const result = await app.get(RemindersService).runDaily();
      console.log(`Daily reminders: ${result.remembrance} remembrance, ${result.ancestorDays} ancestor-day emails`);
    } finally {
      await app.close();
    }
  };
}
