import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BookingForm } from '@/components/pooja/BookingForm';
import { api, currentUser } from '@/lib/api';
import type { Memorial, MemorialCard, PoojaPackage, Temple } from '@/lib/types';

export const metadata: Metadata = { title: 'Book a pooja', robots: { index: false } };

function param(v: string | string[] | undefined): string | null {
  return typeof v === 'string' && v ? v : null;
}

export default async function BookPoojaPage(props: PageProps<'/pooja/book'>) {
  const sp = await props.searchParams;
  const initial = { memorial: param(sp.memorial), package: param(sp.package), date: param(sp.date) };
  const user = await currentUser();
  if (!user) {
    const back = new URLSearchParams(Object.entries(initial).filter((e): e is [string, string] => e[1] !== null));
    redirect(`/signin?next=${encodeURIComponent(`/pooja/book${back.size ? `?${back}` : ''}`)}`);
  }
  const [{ packages }, { temples }, { memorials }] = await Promise.all([
    api<{ packages: PoojaPackage[] }>('/poojas/packages', { revalidate: 600 }),
    api<{ temples: Temple[] }>('/poojas/temples', { revalidate: 600 }),
    api<{ memorials: MemorialCard[] }>('/memorials/mine'),
  ]);
  let options = memorials;
  // A pooja can be booked for any public memorial, not only the ones you look after.
  if (initial.memorial && !memorials.some((m) => m.slug === initial.memorial)) {
    const m = await api<Memorial | null>(`/memorials/${encodeURIComponent(initial.memorial)}`, { allowMissing: true });
    if (m) {
      options = [
        {
          id: m.id,
          slug: m.slug,
          fullName: m.fullName,
          nameTamil: m.nameTamil,
          birthYear: m.birthYear,
          deathYear: m.deathYear,
          deathDate: m.deathDate,
          deathPlace: m.deathPlace,
          portraitUrl: m.portrait?.thumbUrl ?? null,
          publishedAt: null,
          isSample: m.isSample,
        },
        ...memorials,
      ];
    }
  }

  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <h1 className="text-3xl sm:text-4xl">Book a pooja</h1>
      <p className="mt-2 mb-8 text-ink-soft">We arrange it with the temple and send you photos or a video when it is done.</p>
      <BookingForm packages={packages} temples={temples} memorials={options} initial={initial} user={{ displayName: user.displayName, email: user.email }} />
    </div>
  );
}
