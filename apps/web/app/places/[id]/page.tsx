import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { AncestorDays } from '@/components/AncestorDays';
import { MemorialCard } from '@/components/MemorialCard';
import { api } from '@/lib/api';
import type { MemorialCard as Card, Observance, Place } from '@/lib/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const getPlace = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  return api<{ place: Place; memorials: Card[] } | null>(`/map/places/${id}`, { revalidate: 60, allowMissing: true });
});

export async function generateMetadata(props: PageProps<'/places/[id]'>): Promise<Metadata> {
  const data = await getPlace((await props.params).id);
  if (!data) return { title: 'Place not found' };
  return {
    title: `Remembered in ${data.place.name}`,
    description: `Memorials of people from ${data.place.label} on Amara.`,
  };
}

export default async function PlacePage(props: PageProps<'/places/[id]'>) {
  const { id } = await props.params;
  const data = await getPlace(id);
  if (!data) notFound();
  const { place, memorials } = data;
  const { days } = await api<{ days: Observance[] }>(`/remembrance/ancestor-days?placeId=${place.id}`, { revalidate: 3600 });

  return (
    <div className="container-page py-10 sm:py-14">
      <p className="eyebrow">Remembered in</p>
      <h1 className="mt-1 text-4xl">{place.name}</h1>
      <p className="mt-1 text-ink-soft">{[place.region, place.countryName].filter(Boolean).join(', ')}</p>

      <section className="mt-10" aria-labelledby="people-heading">
        <h2 id="people-heading" className="text-2xl">
          {memorials.length === 0 ? 'No memorials here yet' : `${memorials.length} ${memorials.length === 1 ? 'person' : 'people'}`}
        </h2>
        {memorials.length > 0 ? (
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {memorials.map((m) => (
              <MemorialCard key={m.id} memorial={m} />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-ink-soft">
            Memorials appear here when someone who passed away or rests in {place.name} is remembered.{' '}
            <Link href="/memorials/new" className="text-maroon underline">
              Create a memorial
            </Link>
          </p>
        )}
      </section>

      {days.length > 0 && (
        <section className="mt-14" aria-labelledby="days-heading">
          <h2 id="days-heading" className="text-2xl">
            Days for the ancestors in {place.name}
          </h2>
          <p className="mt-1 mb-5 text-ink-soft">Worked out for sunrise and the moon as seen from {place.name}.</p>
          <AncestorDays days={days} />
        </section>
      )}
    </div>
  );
}
