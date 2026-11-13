import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton, StopReminderButton } from '@/components/account/AccountActions';
import { Portrait } from '@/components/Portrait';
import { api, currentUser } from '@/lib/api';
import { formatDate, lifeYears } from '@/lib/format';
import type { Booking, MemorialCard, ReminderSubscription } from '@/lib/types';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

const STATUS_STYLE: Record<Booking['status'], string> = {
  pending_payment: 'bg-sandal text-ink-soft',
  paid: 'bg-flame/20 text-ink',
  confirmed: 'bg-flame/30 text-ink',
  completed: 'bg-leaf/15 text-leaf',
  cancelled: 'bg-sandal text-ink-faint',
  refunded: 'bg-sandal text-ink-faint',
};

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect('/signin?next=/account');
  const [{ memorials }, { bookings }, { reminders }] = await Promise.all([
    api<{ memorials: MemorialCard[] }>('/memorials/mine'),
    api<{ bookings: Booking[] }>('/poojas/bookings/mine'),
    api<{ reminders: ReminderSubscription[] }>('/reminders/mine'),
  ]);

  return (
    <div className="container-page grid gap-12 py-10 sm:py-14">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your account</p>
          <h1 className="mt-1 text-3xl sm:text-4xl">{user.displayName}</h1>
          <p className="text-ink-soft">{user.email}</p>
        </div>
        <div className="flex gap-2">
          {user.role === 'admin' && (
            <Link href="/admin" className="btn-secondary">
              Staff page
            </Link>
          )}
          <SignOutButton />
        </div>
      </header>

      <section aria-labelledby="memorials-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="memorials-heading" className="text-2xl">
            Memorials you look after
          </h2>
          <Link href="/memorials/new" className="btn-primary">
            Create a memorial
          </Link>
        </div>
        {memorials.length === 0 ? (
          <p className="mt-4 text-ink-soft">You have not made a memorial yet.</p>
        ) : (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {memorials.map((m) => (
              <li key={m.id} className="card flex items-center gap-4 p-3">
                <Portrait name={m.fullName} url={m.portraitUrl} size="sm" className="h-16 w-14 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <Link href={`/m/${m.slug}`} className="block truncate font-serif text-lg hover:text-maroon">
                    {m.fullName}
                  </Link>
                  <p className="text-xs text-ink-faint">
                    {lifeYears(m.birthYear, m.deathYear)}
                    {m.archivedUntil ? ` · Archived until ${m.archivedUntil.slice(0, 4)}` : ''}
                  </p>
                </div>
                <Link href={`/m/${m.slug}/edit`} className="btn-secondary">
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="bookings" className="scroll-mt-24" aria-labelledby="bookings-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="bookings-heading" className="text-2xl">
            Pooja bookings
          </h2>
          <Link href="/pooja/book" className="btn-secondary">
            Book a pooja
          </Link>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-4 text-ink-soft">No bookings yet.</p>
        ) : (
          <ul className="mt-5 divide-y divide-sandal rounded-2xl border border-sandal bg-white">
            {bookings.map((b) => (
              <li key={b.id}>
                <Link href={`/pooja/bookings/${b.reference}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-parchment/60">
                  <span className="w-28 text-sm text-ink-faint">{formatDate(b.requestedDate)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{b.package.name}</span>
                    <span className="block text-sm text-ink-soft">
                      {b.memorial.fullName} · {b.temple}
                    </span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[b.status]}`}>{b.statusText.split(':')[0]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reminders-heading">
        <h2 id="reminders-heading" className="text-2xl">
          Yearly reminders
        </h2>
        {reminders.length === 0 ? (
          <p className="mt-4 text-ink-soft">
            You are not getting reminders yet. Open a memorial and press <span className="font-medium">Remind me every year</span>.
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-sandal rounded-2xl border border-sandal bg-white">
            {reminders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <Link href={`/m/${r.slug}`} className="min-w-0 flex-1 font-medium hover:text-maroon">
                  {r.fullName}
                </Link>
                <span className="text-sm text-ink-soft">
                  {r.confirmedAt
                    ? `${r.leadDays.map((d) => (d === 0 ? 'on the day' : `${d} day${d === 1 ? '' : 's'}`)).join(', ')} before`
                    : 'Waiting for you to confirm by email'}
                </span>
                <StopReminderButton token={r.token} name={r.fullName} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
