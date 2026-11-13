/**
 * Server-side calls to the API. Pages call these while rendering; the
 * visitor's cookie is passed on so the API knows who is signed in.
 */
import 'server-only';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';

/** Where the API is: API_URL, or on Netlify the same site, under the base path (set by next.config.ts). */
export const API_URL = process.env.API_URL ?? process.env.AMARA_SITE_API_URL ?? 'http://localhost:4000';
/**
 * While a preview is password-protected (the site-password edge function on
 * Netlify), the pages' own calls to the API carry the password too.
 */
const SITE_AUTH = process.env.SITE_PASSWORD ? `Basic ${Buffer.from(`amara:${process.env.SITE_PASSWORD}`).toString('base64')}` : undefined;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Options {
  /** Seconds to cache a public response; omit for per-visitor data. */
  revalidate?: number;
  /** Return null instead of showing the 404 page. */
  allowMissing?: boolean;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const personal = options.revalidate === undefined;
  const headers: Record<string, string> = { accept: 'application/json' };
  if (SITE_AUTH) headers.authorization = SITE_AUTH;
  if (personal) {
    const cookie = (await cookies()).toString();
    if (cookie) headers.cookie = cookie;
  }
  const res = await fetch(`${API_URL}/api${path}`, {
    headers,
    ...(personal ? { cache: 'no-store' as const } : { next: { revalidate: options.revalidate } }),
  });
  if (res.status === 404) {
    if (options.allowMissing) return null as T;
    notFound();
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message) ? body.message.join('; ') : (body?.message ?? res.statusText);
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export async function currentUser() {
  const { user } = await api<{ user: import('./types').SessionUser | null }>('/auth/me');
  return user;
}
