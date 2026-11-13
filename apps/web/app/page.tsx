import Link from 'next/link';
import { AncestorDays } from '@/components/AncestorDays';
import { Lamp } from '@/components/Lamp';
import { MemorialCard } from '@/components/MemorialCard';
import { SearchBox } from '@/components/SearchBox';
import { WorldMap } from '@/components/map/WorldMap';
import { api } from '@/lib/api';
import type { MapSummary, MemorialCard as Card, Observance } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PROMISES = [
  {
    title: 'A page that lasts a hundred years',
    body: 'Their story, photos and the tributes of everyone who loved them, kept for a hundred years and passed down to the next keeper of the family.',
    href: '/archive',
    link: 'Where memories are archived',
  },
  {
    title: 'Their thivasam, every year',
    body: 'We work out the thithi from the date, time and place of death, and remind the family before the thivasam and the Amavasai days, wherever they live.',
    href: '/thithi',
    link: 'Work out a thivasam date',
  },
  {
    title: 'A pooja in their name, at any temple',
    body: 'Book an archanai, tharpanam or annadhanam at a temple in Jaffna, Rameswaram, London or your own village temple, with photos when it is done.',
    href: '/pooja',
    link: 'See the poojas',
  },
];

export default async function HomePage() {
  const [summary, recent, ancestor] = await Promise.all([
    api<MapSummary>('/map/summary', { revalidate: 60 }),
    api<{ memorials: Card[] }>('/memorials?limit=8', { revalidate: 60 }),
    api<{ days: Observance[] }>('/remembrance/ancestor-days', { revalidate: 3600 }),
  ]);
  const countries = summary.countries.length;

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-96 max-w-3xl rounded-full bg-flame/20 blur-3xl" aria-hidden="true" />
        <div className="container-page relative flex flex-col items-center pt-14 pb-10 text-center sm:pt-20">
          <Lamp className="h-16 w-16" flicker />
          <p className="eyebrow mt-4">Memorials for Tamil families, wherever they are</p>
          <h1 className="mt-3 max-w-3xl text-4xl leading-[1.1] font-medium text-ink sm:text-6xl">Remembered every year, kept for a hundred.</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">
            A home for the people we have lost: their story and photos, the journey from the village they were born in to where they rest,
            and their thivasam, worked out and remembered every year.
          </p>
          <div className="mt-8 w-full max-w-xl">
            <SearchBox />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
            <Link href="/memorials/new" className="btn-secondary">
              Create a memorial
            </Link>
            <Link href="/thithi" className="btn-quiet">
              When is the thivasam? →
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page" aria-labelledby="map-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="map-heading" className="text-2xl sm:text-3xl">
              Where our families are remembered
            </h2>
            <p className="mt-1 text-ink-soft">Each light is a life. Zoom in from countries to the towns and villages.</p>
          </div>
          <p className="text-sm text-ink-faint">
            {summary.total.toLocaleString('en')} {summary.total === 1 ? 'memorial' : 'memorials'} in {countries} {countries === 1 ? 'country' : 'countries'}
          </p>
        </div>
        <WorldMap summary={summary} />
      </section>

      <section className="container-page mt-16" aria-labelledby="recent-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="recent-heading" className="text-2xl sm:text-3xl">
            Recently remembered
          </h2>
          <Link href="/search" className="text-sm font-medium text-maroon hover:underline">
            Find someone
          </Link>
        </div>
        {recent.memorials.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {recent.memorials.map((m) => (
              <MemorialCard key={m.id} memorial={m} />
            ))}
          </div>
        ) : (
          <p className="card p-6 text-ink-soft">
            No memorials yet. <Link href="/memorials/new" className="text-maroon underline">Create the first one.</Link>
          </p>
        )}
      </section>

      <section className="container-page mt-16" aria-labelledby="ancestors-heading">
        <h2 id="ancestors-heading" className="text-2xl sm:text-3xl">
          Days for the ancestors
        </h2>
        <p className="mt-1 mb-5 max-w-2xl text-ink-soft">
          On these Amavasai days families remember all their ancestors with tharpanam. Dates are for Chennai; they can differ by a day
          elsewhere.
        </p>
        <AncestorDays days={ancestor.days} />
      </section>

      <section className="container-page mt-16">
        <div className="rule mb-12" />
        <div className="grid gap-8 md:grid-cols-3">
          {PROMISES.map((p) => (
            <div key={p.title}>
              <h3 className="text-xl">{p.title}</h3>
              <p className="mt-2 text-ink-soft">{p.body}</p>
              <Link href={p.href} className="mt-3 inline-block text-sm font-medium text-maroon hover:underline">
                {p.link}
              </Link>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
