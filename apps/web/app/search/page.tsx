import type { Metadata } from 'next';
import Link from 'next/link';
import { MemorialCard } from '@/components/MemorialCard';
import { SearchBox } from '@/components/SearchBox';
import { api } from '@/lib/api';
import type { MapSummary, MemorialCard as Card, Place } from '@/lib/types';

export async function generateMetadata(props: PageProps<'/search'>): Promise<Metadata> {
  const { q } = await props.searchParams;
  const query = typeof q === 'string' ? q.trim() : '';
  return { title: query ? `“${query}”` : 'Find someone', robots: query ? { index: false } : undefined };
}

export default async function SearchPage(props: PageProps<'/search'>) {
  const { q } = await props.searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 120) : '';
  const searching = query.length >= 2;
  const [results, places, summary, recent] = await Promise.all([
    searching ? api<{ memorials: Card[] }>(`/memorials/search?q=${encodeURIComponent(query)}`, { revalidate: 30 }) : null,
    searching ? api<{ places: Place[] }>(`/places?q=${encodeURIComponent(query)}`, { revalidate: 300 }) : null,
    searching ? api<MapSummary>('/map/summary', { revalidate: 60 }) : null,
    searching ? null : api<{ memorials: Card[] }>('/memorials?limit=12', { revalidate: 60 }),
  ]);
  // A town is suggested only when someone is remembered there, so a name search does not list far-off places that sound alike.
  const counts = new Map(summary?.places.features.map((f) => [f.properties.id, f.properties.count]) ?? []);
  const placeMatches = (places?.places ?? []).filter((p) => counts.has(p.id)).slice(0, 4);

  return (
    <div className="container-page py-10 sm:py-14">
      <h1 className="text-3xl sm:text-4xl">Find someone</h1>
      <p className="mt-2 max-w-2xl text-ink-soft">
        Search by their name, in English or Tamil. Spellings differ from family to family, so close matches are shown too.
      </p>
      <div className="mt-6 max-w-2xl">
        <SearchBox defaultValue={query} autoFocus={!query} size="md" />
      </div>

      {results && (
        <section className="mt-10" aria-live="polite">
          <h2 className="text-lg text-ink-soft">
            {results.memorials.length === 0
              ? `No one found for “${query}”`
              : `${results.memorials.length}${results.memorials.length === 30 ? '+' : ''} ${results.memorials.length === 1 ? 'person' : 'people'} found for “${query}”`}
          </h2>
          {placeMatches.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-ink-faint">Or everyone remembered in</span>
              {placeMatches.map((p) => (
                <Link key={p.id} href={`/places/${p.id}`} className="rounded-full border border-sandal bg-white px-3 py-1 hover:border-maroon hover:text-maroon">
                  {p.name}, {p.countryName} <span className="text-ink-faint">({counts.get(p.id)})</span>
                </Link>
              ))}
            </div>
          )}
          {results.memorials.length > 0 ? (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {results.memorials.map((m) => (
                <MemorialCard key={m.id} memorial={m} />
              ))}
            </div>
          ) : (
            <div className="card mt-6 max-w-2xl p-6">
              <p>Try another spelling, or just the given name. If there is no memorial yet, you can make one for them.</p>
              <Link href="/memorials/new" className="btn-primary mt-4">
                Create a memorial
              </Link>
            </div>
          )}
        </section>
      )}

      {recent && recent.memorials.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl">Recently remembered</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {recent.memorials.map((m) => (
              <MemorialCard key={m.id} memorial={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
