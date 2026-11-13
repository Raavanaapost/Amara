import Link from 'next/link';
import { formatDate, inDays } from '@/lib/format';
import type { Observance } from '@/lib/types';

/** The coming days for remembering all ancestors: Thai, Aadi and Mahalaya Amavasai. */
export function AncestorDays({ days, compact = false }: { days: Observance[]; compact?: boolean }) {
  return (
    <ul className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
      {days.map((d) => (
        <li key={`${d.kind}-${d.date}`} className="card flex flex-col p-4">
          <p className="text-xs font-medium text-ink-faint">{inDays(d.date)}</p>
          <h3 className="mt-1 font-serif text-lg leading-snug">{d.name}</h3>
          <p lang="ta" className="text-sm text-ink-soft">
            {d.nameTa}
          </p>
          <p className="mt-2 text-sm font-medium text-maroon">
            {formatDate(d.date)}
            {d.endDate && ` to ${formatDate(d.endDate)}`}
          </p>
          {!compact && <p className="mt-2 flex-1 text-sm text-ink-soft">{d.description}</p>}
          {!compact && d.kind !== 'mahalaya_paksham' && (
            <Link href={`/pooja/book?package=tharpanam&date=${d.date}`} className="mt-3 text-sm font-medium text-maroon hover:underline">
              Book a tharpanam
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
