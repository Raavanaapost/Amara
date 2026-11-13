import type { Metadata } from 'next';
import Link from 'next/link';
import { ArchivePurchase } from '@/components/archive/ArchivePurchase';
import { Lamp } from '@/components/Lamp';
import { api, currentUser } from '@/lib/api';
import type { ArchivePlan, MemorialCard } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Where memories are archived',
  description: 'Keep a memorial for a hundred years with one payment: every photo, story and tribute, passed down to the next keeper in the family.',
};

const QUESTIONS: [string, string][] = [
  [
    'Is a memorial free without the archive?',
    'Yes. Anyone can create a memorial, share it and receive tributes and thivasam reminders at no cost. The archive is for families who want it kept, with its photos and stories, for a hundred years.',
  ],
  [
    'What does “passed down the family” mean?',
    'You name the next keeper when you archive the memorial. If you can no longer look after it, we hand it to them, so it stays in the family.',
  ],
  ['Is it really one payment?', 'Yes. There is no subscription and nothing to renew. The archive runs for a hundred years from the day you pay.'],
  [
    'Can we take a copy?',
    'Yes, at any time. The whole memorial downloads as one open file with every photo, so the family always has its own copy as well.',
  ],
];

export default async function ArchivePage(props: PageProps<'/archive'>) {
  const { memorial } = await props.searchParams;
  const [{ plans }, user] = await Promise.all([api<{ plans: ArchivePlan[] }>('/archive/plans', { revalidate: 3600 }), currentUser()]);
  const mine = user ? (await api<{ memorials: MemorialCard[] }>('/memorials/mine')).memorials : [];
  const preselected = typeof memorial === 'string' ? memorial : null;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-sandal bg-gradient-to-b from-parchment to-ivory">
        <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-flame/15 blur-3xl" aria-hidden="true" />
        <div className="container-page relative flex flex-col items-center py-14 text-center sm:py-20">
          <Lamp className="h-14 w-14" />
          <p className="eyebrow mt-4">The Amara archive</p>
          <h1 className="mt-2 text-4xl font-medium sm:text-5xl">Where memories are archived</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            One payment keeps a memorial for a hundred years: every photo, story and tribute, with the thivasam worked out for every year,
            passed down to the next keeper in the family.
          </p>
        </div>
      </section>

      <div className="container-page grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <section aria-labelledby="plans-heading">
          <h2 id="plans-heading" className="sr-only">
            Plans
          </h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {plans.map((p) => (
              <div key={p.tier} className={`card flex flex-col p-6 ${p.tier === 'family' ? 'border-gold/50' : ''}`}>
                <p className="eyebrow">{p.people === 1 ? 'For one person' : `For up to ${p.people} people`}</p>
                <h3 className="mt-1 text-2xl">{p.name}</h3>
                <p className="mt-3 font-serif text-3xl text-maroon">
                  {p.prices.find((x) => x.currency === 'USD')?.amount}
                  <span className="ml-1 font-sans text-sm text-ink-faint">once</span>
                </p>
                <p className="text-xs text-ink-faint">
                  or {p.prices
                    .filter((x) => x.currency !== 'USD')
                    .map((x) => x.amount)
                    .join(' · ')}
                </p>
                <ul className="mt-5 grid gap-2.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true">
                        <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-6">
            <h2 className="text-2xl">Questions families ask</h2>
            <dl className="grid gap-5">
              {QUESTIONS.map(([q, a]) => (
                <div key={q}>
                  <dt className="font-medium">{q}</dt>
                  <dd className="mt-1 text-ink-soft">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {!user ? (
            <div className="card p-6">
              <h2 className="text-xl">Archive a memorial</h2>
              <p className="mt-2 text-sm text-ink-soft">Sign in to archive a memorial you look after.</p>
              <Link href={`/signin?next=${encodeURIComponent(`/archive${preselected ? `?memorial=${preselected}` : ''}`)}`} className="btn-primary mt-4">
                Sign in
              </Link>
            </div>
          ) : mine.length === 0 ? (
            <div className="card p-6">
              <h2 className="text-xl">Archive a memorial</h2>
              <p className="mt-2 text-sm text-ink-soft">Once you have made a memorial, you can archive it here.</p>
              <Link href="/memorials/new" className="btn-primary mt-4">
                Create a memorial
              </Link>
            </div>
          ) : (
            <ArchivePurchase plans={plans} memorials={mine} preselected={preselected} />
          )}
        </aside>
      </div>
    </div>
  );
}
