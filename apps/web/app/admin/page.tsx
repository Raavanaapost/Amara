import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { BookingAdmin, ReportActions, RunReminders } from '@/components/admin/AdminTools';
import { PendingTributes } from '@/components/editor/PendingTributes';
import { api, currentUser } from '@/lib/api';
import { formatDate, money, relativeTime } from '@/lib/format';
import type { Booking, Tribute } from '@/lib/types';

export const metadata: Metadata = { title: 'Staff', robots: { index: false } };

interface Overview {
  memorials: number;
  users: number;
  pendingTributes: number;
  openReports: number;
  bookingsToArrange: number;
  reminderSubscribers: number;
  paidOrders: number;
}
interface Report {
  id: string;
  targetType: string;
  reason: string;
  status: string;
  reporterEmail: string | null;
  memorial: { slug: string; fullName: string } | null;
  createdAt: string;
}
interface Email {
  id: string;
  to: string;
  subject: string;
  text: string;
  kind: string;
  status: string;
  error: string | null;
  createdAt: string;
}
interface Order {
  id: string;
  product: string;
  description: string;
  amountMinor: number;
  currency: string;
  status: string;
  provider: string;
  createdAt: string;
}

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect('/signin?next=/admin');
  if (user.role !== 'admin') notFound();
  const [overview, { tributes }, { reports }, { bookings }, { emails }, { orders }] = await Promise.all([
    api<Overview>('/admin/overview'),
    api<{ tributes: Tribute[] }>('/admin/tributes/pending'),
    api<{ reports: Report[] }>('/admin/reports'),
    api<{ bookings: Booking[] }>('/admin/bookings'),
    api<{ emails: Email[] }>('/admin/outbox'),
    api<{ orders: Order[] }>('/admin/orders'),
  ]);
  const openReports = reports.filter((r) => r.status === 'open');
  const active = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'refunded');

  const tiles: [string, number, string][] = [
    ['Memorials', overview.memorials, ''],
    ['Accounts', overview.users, ''],
    ['Messages waiting', overview.pendingTributes, '#messages'],
    ['Open reports', overview.openReports, '#reports'],
    ['Poojas to arrange', overview.bookingsToArrange, '#bookings'],
    ['Reminder subscribers', overview.reminderSubscribers, '#reminders'],
    ['Paid orders', overview.paidOrders, '#orders'],
  ];

  return (
    <div className="container-page grid gap-12 py-10">
      <header>
        <p className="eyebrow">Staff</p>
        <h1 className="mt-1 text-3xl">Looking after Amara</h1>
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {tiles.map(([label, n, href]) => (
            <li key={label} className="card p-4">
              <a href={href || undefined} className="block">
                <span className="block font-serif text-3xl text-maroon">{n.toLocaleString('en')}</span>
                <span className="text-sm text-ink-soft">{label}</span>
              </a>
            </li>
          ))}
        </ul>
      </header>

      <section id="bookings" className="scroll-mt-24">
        <h2 className="text-2xl">Pooja bookings</h2>
        {active.length === 0 ? (
          <p className="mt-3 text-ink-soft">No bookings.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {active.map((b) => (
              <li key={b.id} className="card grid gap-3 p-4">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-medium">{formatDate(b.requestedDate)}</span>
                  <span>{b.package.name}</span>
                  <Link href={`/pooja/bookings/${b.reference}`} className="text-sm text-maroon hover:underline">
                    {b.reference}
                  </Link>
                  <span className="ml-auto text-sm text-ink-faint">
                    {b.statusText} · {b.amount}
                  </span>
                </div>
                <p className="text-sm text-ink-soft">
                  For {b.sankalpam.deceasedName} at {b.temple}. Contact {b.contactName}, {b.contactEmail}
                  {b.contactPhone ? `, ${b.contactPhone}` : ''}.
                </p>
                <BookingAdmin booking={b} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="messages" className="scroll-mt-24">
        <h2 className="mb-4 text-2xl">Messages waiting on any memorial</h2>
        <PendingTributes tributes={tributes} />
      </section>

      <section id="reports" className="scroll-mt-24">
        <h2 className="text-2xl">Reports</h2>
        {openReports.length === 0 ? (
          <p className="mt-3 text-ink-soft">No open reports.</p>
        ) : (
          <ul className="mt-4 grid gap-3">
            {openReports.map((r) => (
              <li key={r.id} className="card flex flex-wrap items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-faint">
                    A {r.targetType} on{' '}
                    {r.memorial ? (
                      <Link href={`/m/${r.memorial.slug}`} className="text-maroon hover:underline">
                        {r.memorial.fullName}
                      </Link>
                    ) : (
                      'a removed memorial'
                    )}{' '}
                    · {relativeTime(r.createdAt)}
                    {r.reporterEmail ? ` · ${r.reporterEmail}` : ''}
                  </p>
                  <p className="mt-1">{r.reason}</p>
                </div>
                <ReportActions id={r.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="reminders" className="scroll-mt-24">
        <h2 className="text-2xl">Reminders</h2>
        <p className="mt-1 mb-4 text-ink-soft">Reminders go out automatically every morning. You can also send today&apos;s now.</p>
        <RunReminders />
      </section>

      <section id="outbox" className="scroll-mt-24">
        <h2 className="text-2xl">Emails</h2>
        <p className="mt-1 text-ink-soft">The latest emails. While email sending is off, they are kept here instead of being sent.</p>
        <ul className="mt-4 divide-y divide-sandal rounded-2xl border border-sandal bg-white">
          {emails.slice(0, 40).map((e) => (
            <li key={e.id}>
              <details className="px-4 py-2.5">
                <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 text-sm">
                  <span className="font-medium">{e.subject}</span>
                  <span className="text-ink-faint">to {e.to}</span>
                  <span className="ml-auto text-xs text-ink-faint">
                    {e.kind} · {e.status} · {relativeTime(e.createdAt)}
                  </span>
                </summary>
                <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-parchment p-3 text-xs whitespace-pre-wrap">{e.text}</pre>
                {e.error && <p className="error-text">{e.error}</p>}
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section id="orders" className="scroll-mt-24">
        <h2 className="text-2xl">Orders</h2>
        <ul className="mt-4 divide-y divide-sandal rounded-2xl border border-sandal bg-white text-sm">
          {orders.slice(0, 50).map((o) => (
            <li key={o.id} className="flex flex-wrap items-baseline gap-x-4 px-4 py-2.5">
              <span className="w-32 text-ink-faint">{formatDate(o.createdAt.slice(0, 10))}</span>
              <span className="min-w-0 flex-1">{o.description}</span>
              <span>{money(o.amountMinor, o.currency)}</span>
              <span className="w-28 text-right text-ink-faint">
                {o.status} · {o.provider}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
