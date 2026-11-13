import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CauseEditor } from '@/components/editor/CauseEditor';
import { DetailsEditor } from '@/components/editor/DetailsEditor';
import { ExportButton } from '@/components/editor/ExportButton';
import { JourneyEditor } from '@/components/editor/JourneyEditor';
import { NoticesEditor } from '@/components/editor/NoticesEditor';
import { PendingTributes } from '@/components/editor/PendingTributes';
import { PhotosEditor } from '@/components/editor/PhotosEditor';
import { RemembranceEditor } from '@/components/editor/RemembranceEditor';
import { Section } from '@/components/editor/Saved';
import { ShareButton } from '@/components/memorial/ShareButton';
import { api } from '@/lib/api';
import { callName, formatDate } from '@/lib/format';
import type { Memorial, Tribute } from '@/lib/types';

export const metadata: Metadata = { title: 'Edit memorial', robots: { index: false } };

export default async function EditMemorialPage(props: PageProps<'/m/[slug]/edit'>) {
  const { slug } = await props.params;
  const { created } = await props.searchParams;
  const m = await api<Memorial>(`/memorials/${encodeURIComponent(slug)}`);
  if (!m.viewer.signedIn) redirect(`/signin?next=${encodeURIComponent(`/m/${slug}/edit`)}`);
  if (!m.viewer.canEdit) {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <h1 className="text-3xl">Only the family can change this memorial</h1>
        <p className="mt-3 text-ink-soft">
          If you are family and want to help look after {m.fullName}&apos;s memorial, please ask the person who created it. You can still leave a message on the memorial.
        </p>
        <Link href={`/m/${m.slug}`} className="btn-primary mt-6">
          Back to the memorial
        </Link>
      </div>
    );
  }
  const { pendingTributes } = await api<{ pendingTributes: Tribute[] }>(`/memorials/${m.id}/manage`);
  const name = callName(m);
  const sections: [string, string][] = [
    ['photos', 'Photos'],
    ['details', 'Details'],
    ['journey', 'Life journey'],
    ['notices', 'Notices'],
    ['remembrance', 'Thivasam dates'],
    ['messages', `Messages waiting${pendingTributes.length ? ` (${pendingTributes.length})` : ''}`],
    ['cause', 'Cause of death'],
    ['keep', 'Archive and download'],
  ];

  return (
    <div className="container-page grid gap-10 py-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Sections" className="hidden lg:block">
        <ul className="sticky top-24 grid gap-1 text-sm">
          {sections.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-lg px-3 py-1.5 text-ink-soft hover:bg-parchment hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid min-w-0 gap-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Looking after the memorial of</p>
            <h1 className="mt-1 text-3xl sm:text-4xl">{m.fullName}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareButton title={`In loving memory of ${m.fullName}`} url={`/m/${m.slug}`} />
            <Link href={`/m/${m.slug}`} className="btn-primary">
              View the memorial
            </Link>
          </div>
        </header>

        {created && (
          <div className="rounded-2xl border border-gold/40 bg-gradient-to-br from-white to-parchment p-5" role="status">
            <p className="font-serif text-xl">{m.fullName}&apos;s memorial is ready.</p>
            <p className="mt-1 text-ink-soft">
              Add a portrait and photos, the steps of {name}&apos;s life, and the funeral details. Then share the link with the family so they can light a lamp and write a message.
            </p>
          </div>
        )}

        <Section id="photos" title="Photos" intro="The portrait appears at the top of the memorial and on the map.">
          <PhotosEditor personId={m.id} photos={m.photos} portraitId={m.portrait?.id ?? null} name={name} />
        </Section>

        <Section id="details" title="Details">
          <DetailsEditor memorial={m} />
        </Section>

        <Section id="journey" title="Life journey" intro={`From where ${name} was born to where they rest. Each step with a place is drawn on the journey map.`}>
          <JourneyEditor personId={m.id} events={m.lifeEvents} bornIn={m.birthPlace?.name ?? null} diedIn={m.deathPlace?.name ?? null} />
        </Section>

        <Section id="notices" title="Notices" intro="The obituary, funeral arrangements, the 31st day and first-year remembrance, and the family's thanks.">
          <NoticesEditor
            personId={m.id}
            notices={m.notices}
            fullName={m.fullName}
            timeZone={m.deathPlace?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}
            placeName={m.deathPlace?.name ?? 'the place of passing'}
          />
        </Section>

        <Section id="remembrance" title="Thivasam dates" intro="How the yearly day of remembrance is worked out, and the dates for the coming years.">
          <RemembranceEditor personId={m.id} remembrance={m.remembrance} />
        </Section>

        <Section id="messages" title="Messages waiting" intro="Messages from visitors who are not signed in wait here until you publish them.">
          <PendingTributes tributes={pendingTributes} />
        </Section>

        <Section id="cause" title="Cause of death" intro="Optional, and private unless you choose otherwise.">
          <CauseEditor personId={m.id} current={m.causeOfDeath} />
        </Section>

        <Section id="keep" title="Archive and download">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="card p-5">
              <h3 className="text-lg">The 100-year archive</h3>
              {m.archive && m.archive.tier !== 'free' ? (
                <p className="mt-2 text-sm text-ink-soft">
                  {name}&apos;s memorial is kept in the Amara archive until {formatDate(m.archive.endsOn)}.
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-ink-soft">A one-time payment keeps every photo, story and tribute for a hundred years, with a named successor in the family.</p>
                  <Link href={`/archive?memorial=${m.slug}`} className="btn-primary mt-3">
                    See the archive plans
                  </Link>
                </>
              )}
            </div>
            <div className="card p-5">
              <h3 className="text-lg">Download a copy</h3>
              <p className="mt-2 mb-3 text-sm text-ink-soft">Everything on the memorial in one open file, with links to every photo. Keep it with your family papers.</p>
              <ExportButton personId={m.id} slug={m.slug} />
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}
