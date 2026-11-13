'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import { formatDate, inDays, ordinal } from '@/lib/format';
import type { Place, ThithiResult } from '@/lib/types';
import { AncestorDays } from '../AncestorDays';
import { PlacePicker } from '../forms/PlacePicker';

function timeIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
}

export function ThithiCalculator() {
  const router = useRouter();
  const params = useSearchParams();
  const [date, setDate] = useState(params.get('date') ?? '');
  const [time, setTime] = useState(params.get('time') ?? '');
  const [place, setPlace] = useState<Place | null>(null);
  const [ritesPlace, setRitesPlace] = useState<Place | null>(null);
  const [result, setResult] = useState<ThithiResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const today = new Date().toISOString().slice(0, 10);

  async function calculate(d: string, t: string, p: Place, r: Place | null, scroll: boolean) {
    setBusy(true);
    setError(null);
    try {
      const q = new URLSearchParams({ date: d, placeId: p.id });
      if (t) q.set('time', t);
      if (r) q.set('ritesPlaceId', r.id);
      const res = await call<ThithiResult>('GET', `/remembrance/calculate?${q}`);
      setResult(res);
      const url = new URLSearchParams({ date: d, place: p.id });
      if (t) url.set('time', t);
      if (r) url.set('rites', r.id);
      router.replace(`/thithi?${url}`, { scroll: false });
      if (scroll) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setError(errorMessage(e));
      setResult(null);
    } finally {
      setBusy(false);
    }
  }

  // A shared link (/thithi?date=…&place=…) shows its result straight away.
  useEffect(() => {
    const d = params.get('date');
    const placeId = params.get('place');
    if (!d || !placeId) return;
    const ritesId = params.get('rites');
    (async () => {
      try {
        const p = await call<Place>('GET', `/places/${placeId}`);
        const r = ritesId ? await call<Place>('GET', `/places/${ritesId}`) : null;
        setPlace(p);
        setRitesPlace(r);
        await calculate(d, params.get('time') ?? '', p, r, false);
      } catch {
        // A broken link just leaves the form empty.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on the first visit
  }, []);

  const d = result?.death;
  const next = result?.upcoming[0];
  const zone = result?.deathPlace.timeZone ?? 'UTC';

  return (
    <div className="grid gap-10">
      <form
        className="card grid gap-5 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (place) void calculate(date, time, place, ritesPlace, true);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <label>
            <span className="label">Date of passing</span>
            <input className="input" type="date" value={date} max={today} min="1900-01-01" onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label>
            <span className="label">
              Time <span className="font-normal text-ink-faint">(if known)</span>
            </span>
            <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>
        <PlacePicker label="Place of passing" value={place} onChange={setPlace} required hint="The town or city, so we can use its sunrise and time zone." />
        <PlacePicker
          label={
            <>
              Where the family will keep the thivasam <span className="font-normal text-ink-faint">(optional)</span>
            </>
          }
          value={ritesPlace}
          onChange={setRitesPlace}
          hint="If the family now lives elsewhere, the date is worked out for there."
        />
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary justify-self-start" disabled={busy || !place || !date}>
          {busy ? 'Working it out…' : 'Find the thithi and thivasam dates'}
        </button>
      </form>

      {result && d && (
        <div ref={resultRef} className="grid scroll-mt-24 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-live="polite">
          <section className="card p-6">
            <p className="eyebrow">The thithi of passing</p>
            <p className="mt-2 font-serif text-3xl text-maroon">{d.thithiName.en}</p>
            <p lang="ta" className="text-lg text-ink-soft">
              {d.thithiName.ta}
            </p>
            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-faint">Tamil date</dt>
                <dd className="text-right">
                  {d.tamilMonthName.en} {d.tamilDay} <span lang="ta" className="text-ink-soft">({d.tamilMonthName.ta})</span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-faint">Paksham</dt>
                <dd className="text-right">
                  {d.pakshaName.en} ({d.pakshaName.sanskrit})
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-faint">Nakshatram</dt>
                <dd className="text-right">
                  {d.nakshatramName.en} <span lang="ta" className="text-ink-soft">({d.nakshatramName.ta})</span>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-faint">This thithi ran</dt>
                <dd className="text-right">
                  {timeIn(d.thithiStart, zone)} to {timeIn(d.thithiEnd, zone)}
                </dd>
              </div>
            </dl>
            {!d.timeKnown && <p className="mt-4 rounded-lg bg-parchment p-3 text-xs text-ink-soft">The time of passing was not given, so midday was used. If the thithi changed that day, the time matters.</p>}
            {d.nearThithiChange && (
              <p className="mt-3 rounded-lg bg-flame/15 p-3 text-xs text-ink">
                The thithi changed within a few hours of the time of passing. Please check the thithi with your priest.
              </p>
            )}
          </section>

          <section className="card p-6">
            <p className="eyebrow">The thivasam</p>
            {next ? (
              <>
                <p className="mt-2 text-sm text-ink-faint">
                  {ordinal(next.anniversary)} year · {inDays(next.date)}
                </p>
                <p className="font-serif text-3xl text-maroon">
                  {next.weekday}, {formatDate(next.date)}
                </p>
                {next.tamilDate && <p className="text-ink-soft">{next.tamilDate}</p>}
                {next.notes.length > 0 && <p className="mt-2 text-xs text-ink-soft">{next.notes.join(' ')}</p>}
                <ul className="mt-4 divide-y divide-sandal text-sm">
                  {result.upcoming.slice(1).map((u) => (
                    <li key={u.date} className="flex justify-between gap-3 py-2">
                      <span className="text-ink-faint">{u.date.slice(0, 4)}</span>
                      <span>
                        {u.weekday.slice(0, 3)}, {formatDate(u.date)}
                        {u.tamilDate && <span className="text-ink-faint"> · {u.tamilDate}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-ink-soft">No dates could be worked out.</p>
            )}
            {result.nextAnniversary && <p className="mt-3 text-xs text-ink-faint">English-date anniversary: {formatDate(result.nextAnniversary.date)}.</p>}
            <p className="mt-2 text-xs text-ink-faint">
              For {result.ritesPlace.label}. Temples that follow the Vakya panchangam can differ by a day; please confirm with your priest.
            </p>
          </section>

          <section className="rounded-2xl border border-gold/40 bg-gradient-to-br from-white to-parchment p-6 lg:col-span-2">
            <h2 className="text-xl">Never miss the thivasam</h2>
            <p className="mt-1 max-w-2xl text-ink-soft">
              Make a memorial and Amara reminds the whole family before the thivasam every year, and before the Amavasai days for all ancestors.
            </p>
            <Link href="/memorials/new" className="btn-primary mt-4">
              Create a memorial
            </Link>
          </section>

          {result.ancestorDays.length > 0 && (
            <section className="lg:col-span-2">
              <h2 className="mb-4 text-xl">Days for all the ancestors</h2>
              <AncestorDays days={result.ancestorDays} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
