/** Calls from the browser to the API, through the site's /api rewrite. */

import { withBase } from './base-path';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Messages by field name, from the API's validation errors ("email: Invalid email"). */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function call<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const res = await fetch(withBase(`/api${path}`), {
    method,
    credentials: 'same-origin',
    headers: {
      accept: 'application/json',
      // The API refuses changes that do not carry this header, which a form on another site cannot send.
      'x-requested-with': 'amara-web',
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const raw = (data as { message?: string | string[] } | null)?.message ?? res.statusText;
    const messages = Array.isArray(raw) ? raw : [raw];
    const fields: Record<string, string> = {};
    const general: string[] = [];
    for (const m of messages) {
      const match = /^([\w.]+): (.+)$/.exec(m);
      if (match) fields[match[1]!] ??= match[2]!;
      else general.push(m);
    }
    const summary = general.length > 0 ? general.join(' ') : 'Please check the highlighted fields.';
    throw new ApiError(res.status, res.status === 429 ? 'Too many attempts. Please wait a minute and try again.' : summary, fields);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}
