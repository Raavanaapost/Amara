import { z } from 'zod';

export const uuid = z.uuid();
/** True when the year, month and day (where given) make a real calendar date. */
function isRealDate(value: string): boolean {
  const [y, m = 1, d = 1] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y!, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const civilDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine(isRealDate, 'That date does not exist');
/** A full or partial date: YYYY, YYYY-MM or YYYY-MM-DD. */
export const partialDate = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'Use YYYY, YYYY-MM or YYYY-MM-DD')
  .refine(isRealDate, 'That date does not exist');
export const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the 24-hour format HH:mm');
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));
export const email = z
  .email()
  .max(254)
  .transform((v) => v.trim().toLowerCase());

export type Precision = 'day' | 'month' | 'year';

/** Turns a partial date into a storable date plus its precision. */
export function toStoredDate(value: string): { date: string; precision: Precision } {
  const [y, m, d] = value.split('-');
  if (d) return { date: value, precision: 'day' };
  if (m) return { date: `${y}-${m}-01`, precision: 'month' };
  return { date: `${y}-01-01`, precision: 'year' };
}

export function fromStoredDate(date: string | null, precision: Precision): string | null {
  if (!date) return null;
  if (precision === 'year') return date.slice(0, 4);
  if (precision === 'month') return date.slice(0, 7);
  return date;
}
