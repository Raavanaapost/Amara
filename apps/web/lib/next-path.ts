/** Only same-site paths are followed after signing in, never another site. */
export function safeNext(value: string | string[] | undefined, fallback = '/account'): string {
  const next = Array.isArray(value) ? value[0] : value;
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
