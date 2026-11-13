/**
 * The path the site is served under when it does not have its own domain,
 * such as /temp/amara. Next.js adds it to links and pages; anything written
 * as a plain URL (fetch calls, form actions, files in public/) needs it added.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export function withBase(path: string): string {
  return `${BASE_PATH}${path}`;
}
