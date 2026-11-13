const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2021-03-14" → "14 March 2021"; "2021-03" → "March 2021"; "1931" → "1931". */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const [y, m, d] = value.split('-');
  if (!m) return y!;
  const month = MONTHS[Number(m) - 1];
  return d ? `${Number(d)} ${month} ${y}` : `${month} ${y}`;
}

export function formatDateWithDay(value: string, weekday?: string): string {
  return weekday ? `${weekday}, ${formatDate(value)}` : formatDate(value);
}

export function lifeYears(birthYear: number | null, deathYear: number): string {
  return birthYear ? `${birthYear} – ${deathYear}` : `Died ${deathYear}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function daysUntil(date: string, today = new Date()): number {
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((Date.parse(`${date}T00:00:00Z`) - start) / 86_400_000);
}

export function inDays(date: string): string {
  const n = daysUntil(date);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n < 0) return `${-n} days ago`;
  if (n < 60) return `in ${n} days`;
  const months = Math.round(n / 30.4);
  return months < 12 ? `in ${months} months` : `in ${Math.round(n / 36.5) / 10} years`;
}

export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase();
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - Date.parse(iso);
  const days = Math.floor(diff / 86_400_000);
  if (days < 1) {
    const hours = Math.floor(diff / 3_600_000);
    return hours < 1 ? 'just now' : `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(iso.slice(0, 10));
}

export const CURRENCIES = ['USD', 'GBP', 'CAD', 'EUR', 'AUD', 'INR', 'LKR', 'SGD', 'MYR'] as const;

export function money(minor: number, currency: string): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: minor % 100 === 0 ? 0 : 2 }).format(minor / 100);
}

/** The name used in running text: what the family called them, else the given name, which in Tamil names is usually the last part. */
export function callName(m: { nickname: string | null; fullName: string }): string {
  if (m.nickname) return m.nickname;
  const parts = m.fullName.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1]! : m.fullName;
}
