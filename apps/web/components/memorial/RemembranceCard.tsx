import Link from 'next/link';
import { formatDate, inDays, ordinal } from '@/lib/format';
import type { Memorial } from '@/lib/types';
import { ReminderForm } from './ReminderForm';

/** The yearly day of remembrance: the next thivasam (or English-date anniversary) and the years after. */
export function RemembranceCard({ memorial, firstName }: { memorial: Memorial; firstName: string }) {
  const r = memorial.remembrance;
  const next = r.upcoming[0];
  const thivasam = r.rule.calendar === 'tamil_solar';
  const place = r.rule.ritesPlace;

  return (
    <section id="remembrance" className="card scroll-mt-24 p-5" aria-labelledby="remembrance-heading">
      <p className="eyebrow">{thivasam ? 'Thivasam' : 'Remembrance day'}</p>
      <h2 id="remembrance-heading" className="mt-1 text-xl">
        {thivasam ? 'The next thivasam' : 'The next day of remembrance'}
      </h2>

      {!r.available || !next ? (
        <p className="mt-3 text-sm text-ink-soft">
          To work out the thivasam we need {r.missing.length > 0 ? r.missing.join(' and ') : 'the date and place of death'}.
          {memorial.viewer.canEdit && (
            <>
              {' '}
              <Link href={`/m/${memorial.slug}/edit`} className="text-maroon underline">
                Add them
              </Link>
            </>
          )}
        </p>
      ) : (
        <>
          <div className="mt-4 rounded-xl bg-parchment p-4">
            <p className="text-sm text-ink-faint">
              {ordinal(next.anniversary)} year · {inDays(next.date)}
            </p>
            <p className="mt-1 font-serif text-2xl leading-tight text-maroon">
              {next.weekday}, {formatDate(next.date)}
            </p>
            {thivasam && r.death && (
              <p className="mt-2 text-sm text-ink">
                {next.tamilDate} · {r.death.thithiName.en}
                <span lang="ta" className="block text-ink-soft">
                  {r.death.tamilMonthName.ta} · {r.death.thithiName.ta}
                </span>
              </p>
            )}
            {next.notes.length > 0 && <p className="mt-2 text-xs text-ink-soft">{next.notes.join(' ')}</p>}
            {next.confirmed && <p className="mt-2 text-xs font-medium text-leaf">Confirmed by the family</p>}
          </div>

          {r.upcoming.length > 1 && (
            <ul className="mt-3 divide-y divide-sandal text-sm">
              {r.upcoming.slice(1, 4).map((d) => (
                <li key={d.date} className="flex justify-between gap-3 py-2">
                  <span className="text-ink-soft">{d.date.slice(0, 4)}</span>
                  <span>
                    {d.weekday.slice(0, 3)}, {formatDate(d.date)}
                    {d.tamilDate && <span className="text-ink-faint"> · {d.tamilDate}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-xs leading-relaxed text-ink-faint">
            {thivasam
              ? `Worked out from the thithi of passing${r.death && !r.death.timeKnown ? ' (time of death not known, so midday was used)' : ''}, for ${place ? place.label : 'Chennai'}. Temples that follow the Vakya panchangam can differ by a day; please confirm with your priest.`
              : 'The same English date every year, as the family chose.'}
          </p>
          {thivasam && r.nextAnniversary && (
            <p className="mt-2 text-xs text-ink-faint">English-date anniversary: {formatDate(r.nextAnniversary.date)}.</p>
          )}

          <div className="mt-4 grid gap-2">
            <ReminderForm personId={memorial.id} firstName={firstName} />
            <Link href={`/pooja/book?memorial=${memorial.slug}&date=${next.date}`} className="btn-quiet justify-center">
              Book a pooja for this day
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
