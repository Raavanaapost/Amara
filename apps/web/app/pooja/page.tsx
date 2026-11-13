import type { Metadata } from 'next';
import Link from 'next/link';
import { Flower } from '@/components/Lamp';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import type { PoojaPackage, Temple } from '@/lib/types';

// Rendered per request (with the data cached), so a build does not need the API running.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Poojas in their name',
  description: 'Book an archanai, thivasam, tharpanam or annadhanam in the name of a loved one, at a temple in Sri Lanka, India or abroad, with photos when it is done.',
};

const STEPS = [
  ['Choose the pooja and the day', 'The thivasam, an Amavasai, a birthday, or any day the family chooses.'],
  ['Give the sankalpam details', 'Their name, gothram and nakshatram, and who it is performed by, as the priest will say them.'],
  ['We arrange it with the temple', 'At a temple you choose, your family temple, or one near your native place.'],
  ['Photos or video when it is done', 'Sent to you by email and kept with the booking.'],
];

export default async function PoojaPage() {
  const [{ packages }, { temples }] = await Promise.all([
    api<{ packages: PoojaPackage[] }>('/poojas/packages', { revalidate: 600 }),
    api<{ temples: Temple[] }>('/poojas/temples', { revalidate: 600 }),
  ]);
  const byCountry = new Map<string, Temple[]>();
  for (const t of temples) {
    const country = t.town?.split(', ').pop() ?? 'Other';
    byCountry.set(country, [...(byCountry.get(country) ?? []), t]);
  }

  return (
    <div>
      <section className="border-b border-sandal bg-gradient-to-b from-parchment to-ivory">
        <div className="container-page py-12 sm:py-16">
          <Flower className="h-10 w-10" />
          <h1 className="mt-3 max-w-2xl text-4xl sm:text-5xl">A pooja in their name, at any temple</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            Wherever the family lives now, the thivasam, an archanai or annadhanam can still be done at home in Jaffna, in Tamil Nadu, or at the
            temple you have always gone to.
          </p>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-maroon text-xs font-semibold text-ivory">{i + 1}</span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-ink-soft">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-page py-12" aria-labelledby="poojas-heading">
        <h2 id="poojas-heading" className="text-2xl sm:text-3xl">
          Poojas
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((p) => (
            <div key={p.code} className="card flex flex-col p-6">
              <h3 className="text-xl">{p.name}</h3>
              {p.nameTamil && (
                <p lang="ta" className="text-ink-soft">
                  {p.nameTamil}
                </p>
              )}
              <p className="mt-3 text-sm text-ink-soft">{p.description}</p>
              {p.includes.length > 0 && (
                <ul className="mt-3 grid gap-1.5 text-sm">
                  {p.includes.map((i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                      {i}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <p>
                  <span className="font-serif text-2xl text-maroon">{p.prices.USD !== undefined ? money(p.prices.USD, 'USD') : ''}</span>
                  <span className="block text-xs text-ink-faint">
                    {Object.entries(p.prices)
                      .filter(([c]) => c !== 'USD')
                      .map(([c, v]) => money(v, c))
                      .join(' · ')}
                  </span>
                </p>
                <Link href={`/pooja/book?package=${p.code}`} className="btn-primary">
                  Book
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page pb-14" aria-labelledby="temples-heading">
        <h2 id="temples-heading" className="text-2xl sm:text-3xl">
          Temples you can choose
        </h2>
        <p className="mt-1 max-w-2xl text-ink-soft">
          You can also name your family temple or village kovil when you book. Amara arranges poojas on your behalf and is not run by or
          affiliated with these temples.
        </p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[...byCountry].map(([country, list]) => (
            <div key={country}>
              <h3 className="eyebrow">{country}</h3>
              <ul className="mt-2 grid gap-2">
                {list.map((t) => (
                  <li key={t.id} className="text-sm">
                    <span className="block font-medium">{t.name}</span>
                    <span className="text-ink-faint">
                      {[t.deity, t.town?.split(', ')[0]].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
