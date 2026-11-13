import type { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { AncestorDays } from '@/components/AncestorDays';
import { Lamp } from '@/components/Lamp';
import { Portrait } from '@/components/Portrait';
import { SampleBanner } from '@/components/SampleBanner';
import { JourneyMap } from '@/components/map/JourneyMap';
import { RemembranceCard } from '@/components/memorial/RemembranceCard';
import { ReportLink } from '@/components/memorial/ReportLink';
import { ShareButton } from '@/components/memorial/ShareButton';
import { TributeActions } from '@/components/memorial/TributeActions';
import { TributeForm } from '@/components/memorial/TributeForm';
import { api } from '@/lib/api';
import { callName, formatDate, relativeTime } from '@/lib/format';
import type { Memorial, Notice, Tribute } from '@/lib/types';

const getMemorial = cache((slug: string) => api<Memorial>(`/memorials/${encodeURIComponent(slug)}`));

export async function generateMetadata(props: PageProps<'/m/[slug]'>): Promise<Metadata> {
  const m = await getMemorial((await props.params).slug);
  const years = `${m.birthYear ? `${m.birthYear}–` : ''}${m.deathYear}`;
  const description = (m.bio ?? `In loving memory of ${m.fullName}.`).replace(/\s+/g, ' ').slice(0, 160);
  return {
    title: `${m.fullName} (${years})`,
    description,
    robots: m.isSample || m.visibility === 'unlisted' ? { index: false, follow: false } : undefined,
    openGraph: {
      title: `In loving memory of ${m.fullName}`,
      description,
      images: m.portrait ? [{ url: m.portrait.mediumUrl }] : undefined,
    },
  };
}

const NOTICE_LABEL: Record<Notice['kind'], string> = {
  obituary: 'Obituary',
  funeral: 'Funeral',
  remembrance: 'Remembrance',
  thank_you: 'Thank you',
};

function eventTime(iso: string, timeZone: string | undefined): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: timeZone ?? 'UTC', dateStyle: 'full', timeStyle: 'short' }).format(new Date(iso));
}

function Paragraphs({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={`story ${className}`}>
      {text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className="whitespace-pre-line">
            {p}
          </p>
        ))}
    </div>
  );
}

function Lamps({ tributes, total }: { tributes: Tribute[]; total: number }) {
  if (total === 0) return null;
  const names = [...new Set(tributes.filter((t) => t.kind === 'lamp').map((t) => t.authorName))].slice(0, 3);
  const others = total - names.length;
  return (
    <p className="flex items-center gap-2 text-sm text-ink-soft">
      <Lamp className="h-6 w-6" />
      <span>
        {total === 1 ? 'A lamp lit' : `${total} lamps lit`} by {names.join(', ')}
        {others > 0 && ` and ${others} ${others === 1 ? 'other' : 'others'}`}
      </span>
    </p>
  );
}

export default async function MemorialPage(props: PageProps<'/m/[slug]'>) {
  const m = await getMemorial((await props.params).slug);
  const firstName = callName(m);
  const messages = m.tributes.items.filter((t) => t.kind === 'message' || (t.kind === 'flower' && t.body));
  const flowers = m.tributes.items.filter((t) => t.kind === 'flower' && !t.body);
  const born = [m.birthDate ? formatDate(m.birthDate) : null, m.birthPlace ? `in ${m.birthPlace.name}, ${m.birthPlace.countryName}` : null]
    .filter(Boolean)
    .join(' ');
  const died = [formatDate(m.deathDate), m.deathPlace ? `in ${m.deathPlace.name}, ${m.deathPlace.countryName}` : null].filter(Boolean).join(' ');
  const roots: [string, string][] = [];
  if (m.nativePlace && m.nativePlace.id !== m.birthPlace?.id) roots.push(['Native place', m.nativePlace.label]);
  if (m.kulaDeivam) roots.push(['Kula deivam', m.kulaDeivam]);
  if (m.gothram) roots.push(['Gothram', m.gothram]);
  if (m.nakshatram) roots.push(['Birth star', `${m.nakshatram.en} (${m.nakshatram.ta})`]);

  return (
    <article>
      {m.isSample && <SampleBanner />}
      <header className="relative overflow-hidden border-b border-sandal bg-gradient-to-b from-parchment to-ivory">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-flame/15 blur-3xl" aria-hidden="true" />
        <div className="container-page relative grid items-end gap-8 py-10 md:grid-cols-[minmax(0,260px)_1fr] md:py-14">
          <div className="mx-auto w-48 md:mx-0 md:w-full">
            <Portrait name={m.fullName} url={m.portrait?.mediumUrl} size="lg" className="aspect-[4/5] w-full rounded-3xl shadow-lg ring-1 ring-sandal" />
          </div>
          <div className="text-center md:text-left">
            <p className="eyebrow">In loving memory</p>
            <h1 className="mt-2 text-4xl leading-tight font-medium sm:text-5xl">{m.fullName}</h1>
            {m.nameTamil && (
              <p lang="ta" className="mt-1 text-xl text-ink-soft">
                {m.nameTamil}
              </p>
            )}
            <p className="mt-3 text-lg text-ink">
              {m.birthYear ? `${m.birthYear} – ` : ''}
              {m.deathYear}
              {m.age !== null && <span className="text-ink-soft"> · aged {m.age}</span>}
            </p>
            <dl className="mt-2 grid gap-0.5 text-sm text-ink-soft">
              {born && (
                <div>
                  <dt className="inline">Born </dt>
                  <dd className="inline">{born}</dd>
                </div>
              )}
              <div>
                <dt className="inline">Passed away </dt>
                <dd className="inline">{died}</dd>
              </div>
              {m.restingPlace && m.restingPlace.id !== m.deathPlace?.id && (
                <div>
                  <dt className="inline">Resting in </dt>
                  <dd className="inline">
                    {m.restingPlace.name}, {m.restingPlace.countryName}
                  </dd>
                </div>
              )}
            </dl>
            {m.archive && m.archive.tier !== 'free' && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/70 px-3 py-1 text-xs text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
                Kept in the Amara archive until {formatDate(m.archive.endsOn)}
              </p>
            )}
            <div className="mt-6 flex flex-col items-center gap-3 md:items-start">
              <TributeActions personId={m.id} counts={m.tributes.counts} firstName={firstName} />
              <div className="flex flex-wrap justify-center gap-1 md:justify-start">
                <a href="#tributes" className="btn-quiet">
                  Write a message
                </a>
                <a href="#remembrance" className="btn-quiet">
                  Thivasam dates
                </a>
                <ShareButton title={`In loving memory of ${m.fullName}`} />
                {m.viewer.canEdit && (
                  <Link href={`/m/${m.slug}/edit`} className="btn-secondary">
                    Edit memorial
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-12">
          {m.bio && (
            <section aria-labelledby="story-heading">
              <h2 id="story-heading" className="text-2xl">
                Life story
              </h2>
              <Paragraphs text={m.bio} className="mt-4 max-w-prose text-[17px] leading-relaxed text-ink" />
            </section>
          )}

          {m.notices.length > 0 && (
            <section aria-labelledby="notices-heading">
              <h2 id="notices-heading" className="text-2xl">
                Notices
              </h2>
              <div className="mt-4 grid gap-4">
                {m.notices.map((n) => (
                  <div key={n.id} className="card p-5">
                    <p className="eyebrow">{NOTICE_LABEL[n.kind]}</p>
                    <h3 className="mt-1 text-lg">{n.title}</h3>
                    {n.eventAt && (
                      <p className="mt-1 text-sm font-medium text-maroon">
                        {eventTime(n.eventAt, m.deathPlace?.timeZone)}
                        {n.venue && ` · ${n.venue}`}
                      </p>
                    )}
                    {n.address && <p className="text-sm text-ink-soft">{n.address}</p>}
                    <Paragraphs text={n.body} className="mt-2 text-ink-soft" />
                    {n.livestreamUrl && (
                      <a href={n.livestreamUrl} className="mt-2 inline-block text-sm font-medium text-maroon underline" rel="noopener noreferrer" target="_blank">
                        Watch the livestream
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {m.journey.length > 0 && (
            <section aria-labelledby="journey-heading">
              <h2 id="journey-heading" className="text-2xl">
                {firstName}&apos;s journey
              </h2>
              <p className="mt-1 text-ink-soft">From where they were born to where they rest.</p>
              <div className="mt-4">
                <JourneyMap stops={m.journey} />
              </div>
              <ol className="mt-5 grid gap-3">
                {m.journey.map((s, i) => (
                  <li key={`${s.kind}-${i}`} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-maroon text-xs font-semibold text-ivory">{i + 1}</span>
                    <div>
                      <p className="font-medium">
                        {s.title}
                        {s.year && <span className="font-normal text-ink-faint"> · {s.year}</span>}
                      </p>
                      <p className="text-sm text-ink-soft">{s.place.label}</p>
                      {s.story && <p className="mt-1 text-sm text-ink-soft italic">{s.story}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {m.photos.length > 0 && (
            <section aria-labelledby="photos-heading">
              <h2 id="photos-heading" className="text-2xl">
                Photos
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {m.photos.map((p) => (
                  <a key={p.id} href={p.largeUrl} target="_blank" rel="noopener" className="group block overflow-hidden rounded-xl border border-sandal bg-parchment">
                    {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                    <img src={p.mediumUrl} alt={p.caption ?? `Photo of ${m.fullName}`} className="aspect-square w-full object-cover transition-transform group-hover:scale-[1.03]" loading="lazy" />
                    {(p.caption || p.takenYear) && (
                      <p className="px-3 py-2 text-xs text-ink-soft">
                        {p.caption}
                        {p.takenYear && <span className="text-ink-faint"> · {p.takenYear}</span>}
                      </p>
                    )}
                  </a>
                ))}
              </div>
            </section>
          )}

          <section id="tributes" className="scroll-mt-24" aria-labelledby="tributes-heading">
            <h2 id="tributes-heading" className="text-2xl">
              Tributes
            </h2>
            <div className="mt-3 grid gap-1">
              <Lamps tributes={m.tributes.items} total={m.tributes.counts.lamp} />
              {flowers.length > 0 && (
                <p className="text-sm text-ink-soft">
                  Flowers laid by {flowers.slice(0, 3).map((f) => f.authorName).join(', ')}
                  {flowers.length > 3 && ` and ${flowers.length - 3} others`}
                </p>
              )}
            </div>
            <div className="mt-5">
              <TributeForm personId={m.id} firstName={firstName} />
            </div>
            {messages.length > 0 && (
              <ul className="mt-6 grid gap-4">
                {messages.map((t) => (
                  <li key={t.id} className="border-l-2 border-gold/50 pl-4">
                    <p lang={t.language === 'ta' ? 'ta' : undefined} className="text-[16px] leading-relaxed whitespace-pre-line text-ink">
                      {t.body}
                    </p>
                    <p className="mt-1 text-sm text-ink-faint">
                      {t.authorName}
                      {t.relationship && `, ${t.relationship}`} · {relativeTime(t.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="pt-2">
            <ReportLink targetType="memorial" targetId={m.id} />
          </div>
        </div>

        <aside className="grid content-start gap-6 lg:sticky lg:top-24 lg:self-start">
          <RemembranceCard memorial={m} firstName={firstName} />
          {roots.length > 0 && (
            <section className="card p-5" aria-labelledby="roots-heading">
              <h2 id="roots-heading" className="text-lg">
                Family roots
              </h2>
              <dl className="mt-3 grid gap-2 text-sm">
                {roots.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-ink-faint">{k}</dt>
                    <dd className="text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {m.causeOfDeath && (
            <section className="card p-5 text-sm" aria-label="Cause of death">
              <p className="text-ink-faint">Cause of death{m.causeOfDeath.visibility !== 'public' && ' (only you can see this)'}</p>
              <p className="mt-1">{m.causeOfDeath.label}</p>
              {m.causeOfDeath.detail && <p className="mt-1 text-ink-soft">{m.causeOfDeath.detail}</p>}
            </section>
          )}
          {m.remembrance.ancestorDays.length > 0 && (
            <section aria-labelledby="ancestor-heading">
              <h2 id="ancestor-heading" className="mb-3 text-lg">
                Days for all the ancestors
              </h2>
              <AncestorDays days={m.remembrance.ancestorDays.slice(0, 2)} compact />
            </section>
          )}
          {(!m.archive || m.archive.tier === 'free') && m.viewer.canEdit && (
            <section className="card border-gold/40 bg-gradient-to-br from-white to-parchment p-5">
              <h2 className="text-lg">Keep {firstName}&apos;s memorial for 100 years</h2>
              <p className="mt-1 text-sm text-ink-soft">A one-time payment keeps every photo, story and tribute, and passes the memorial down the family.</p>
              <Link href={`/archive?memorial=${m.slug}`} className="btn-primary mt-3">
                See the archive plans
              </Link>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}
