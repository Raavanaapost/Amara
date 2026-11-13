import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { api, currentUser } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Booking, BookingStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Your pooja booking', robots: { index: false } };

const STEPS: [BookingStatus, string][] = [
  ['pending_payment', 'Booked'],
  ['paid', 'Paid'],
  ['confirmed', 'Arranged with the temple'],
  ['completed', 'Done'],
];

export default async function BookingPage(props: PageProps<'/pooja/bookings/[reference]'>) {
  const { reference } = await props.params;
  if (!(await currentUser())) redirect(`/signin?next=${encodeURIComponent(`/pooja/bookings/${reference}`)}`);
  const b = await api<Booking>(`/poojas/bookings/${encodeURIComponent(reference)}`);
  const reached = STEPS.findIndex(([s]) => s === b.status);
  const stopped = b.status === 'cancelled' || b.status === 'refunded';
  const temple = b.templeChoice === 'any' ? 'A temple near their native place, chosen by Amara' : b.temple;

  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <p className="eyebrow">Booking {b.reference}</p>
      <h1 className="mt-1 text-3xl sm:text-4xl">{b.package.name}</h1>
      <p className="mt-1 text-ink-soft">
        In the name of{' '}
        <Link href={`/m/${b.memorial.slug}`} className="text-maroon hover:underline">
          {b.memorial.fullName}
        </Link>{' '}
        on {formatDate(b.requestedDate)}
      </p>

      <div className="card mt-8 p-5">
        <p className="font-medium">{b.statusText}</p>
        {!stopped && (
          <ol className="mt-4 grid grid-cols-4 gap-2 text-xs">
            {STEPS.map(([s, label], i) => (
              <li key={s} className="grid gap-1.5">
                <span className={`h-1.5 rounded-full ${i <= reached ? 'bg-maroon' : 'bg-sandal'}`} />
                <span className={i <= reached ? 'text-ink' : 'text-ink-faint'}>{label}</span>
              </li>
            ))}
          </ol>
        )}
        {b.adminNote && <p className="mt-4 rounded-lg bg-parchment p-3 text-sm">{b.adminNote}</p>}
        {b.status === 'pending_payment' && <p className="mt-3 text-sm text-ink-soft">This booking has not been paid yet, so it has not been arranged.</p>}
      </div>

      {b.proof.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl">From the temple</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {b.proof.map((p) => (
              <a key={p.id} href={p.largeUrl} target="_blank" rel="noopener" className="overflow-hidden rounded-xl border border-sandal">
                {/* eslint-disable-next-line @next/next/no-img-element -- resized by the API */}
                <img src={p.mediumUrl} alt={p.caption ?? 'Photo from the pooja'} className="aspect-square w-full object-cover" />
              </a>
            ))}
          </div>
        </section>
      )}

      <dl className="mt-8 grid gap-3 text-sm sm:grid-cols-2">
        {(
          [
            ['Temple', temple],
            ['Date', formatDate(b.requestedDate)],
            ['Name in the sankalpam', b.sankalpam.deceasedName],
            ['Gothram', b.sankalpam.gothram],
            ['Nakshatram', b.sankalpam.nakshatram],
            ['Performed by', b.sankalpam.performedBy],
            ['Family members', b.sankalpam.familyMembers?.join(', ')],
            ['Notes for the priest', b.sankalpam.notes],
            ['Contact', [b.contactName, b.contactEmail, b.contactPhone].filter(Boolean).join(' · ')],
            ['Amount', b.amount],
            ['What you receive', b.package.proof === 'video' ? 'A video of the pooja' : 'Photos of the pooja'],
          ] as [string, string | undefined | null][]
        )
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="card p-3">
              <dt className="text-xs text-ink-faint">{k}</dt>
              <dd className="mt-0.5">{v}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-8 text-sm">
        <Link href="/account#bookings" className="text-maroon hover:underline">
          All your bookings
        </Link>
      </p>
    </div>
  );
}
