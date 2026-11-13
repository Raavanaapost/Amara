'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { Notice } from '@/lib/types';

const KINDS: [Notice['kind'], string, string][] = [
  ['obituary', 'Obituary', 'In loving memory of'],
  ['funeral', 'Funeral', 'Funeral and last rites of'],
  ['remembrance', 'Remembrance (31st day, first year)', 'Remembering'],
  ['thank_you', 'Thank you', 'With thanks from the family of'],
];

/** The instant at a wall-clock time in a time zone, e.g. 10:00 in Toronto. */
export function zonedToIso(local: string, timeZone: string): string {
  const [date = '', time = '00:00'] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  const offset = (instant: number) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    }).formatToParts(new Date(instant));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - instant;
  };
  let instant = wall - offset(wall);
  instant = wall - offset(instant);
  return new Date(instant).toISOString();
}

export function NoticesEditor({
  personId,
  notices,
  fullName,
  timeZone,
  placeName,
}: {
  personId: string;
  notices: Notice[];
  fullName: string;
  timeZone: string;
  placeName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Notice['kind']>('funeral');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [when, setWhen] = useState('');
  const [venue, setVenue] = useState('');
  const [address, setAddress] = useState('');
  const [livestreamUrl, setLivestreamUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  function start(k: Notice['kind']) {
    setKind(k);
    setTitle(`${KINDS.find(([v]) => v === k)![2]} ${fullName}`);
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await call('POST', `/memorials/${personId}/notices`, {
        kind,
        title: title.trim(),
        body: body.trim(),
        eventAt: when ? zonedToIso(when, timeZone) : null,
        venue: venue.trim() || null,
        address: address.trim() || null,
        livestreamUrl: livestreamUrl.trim() || null,
      });
      setOpen(false);
      setBody('');
      setWhen('');
      setVenue('');
      setAddress('');
      setLivestreamUrl('');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
    } finally {
      setBusy(false);
    }
  }

  async function remove(n: Notice) {
    if (!window.confirm(`Remove the notice “${n.title}”?`)) return;
    try {
      await call('DELETE', `/notices/${n.id}`);
      router.refresh();
    } catch (err) {
      window.alert(errorMessage(err));
    }
  }

  return (
    <div className="grid gap-4">
      {notices.length > 0 && (
        <ul className="grid gap-3">
          {notices.map((n) => (
            <li key={n.id} className="card flex items-start gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="eyebrow">{KINDS.find(([v]) => v === n.kind)?.[1]}</p>
                <p className="font-medium">{n.title}</p>
                <p className="line-clamp-2 text-sm text-ink-soft">{n.body}</p>
              </div>
              <button type="button" className="text-sm text-ink-faint hover:text-maroon hover:underline" onClick={() => remove(n)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <form onSubmit={submit} className="card grid gap-3 p-5">
          <div className="grid gap-3 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <label>
              <span className="label">Kind of notice</span>
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Notice['kind'])}>
                {KINDS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Heading</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} maxLength={200} />
              {fields.title && <span className="error-text">{fields.title}</span>}
            </label>
          </div>
          <label>
            <span className="label">The notice</span>
            <textarea className="input min-h-32" value={body} onChange={(e) => setBody(e.target.value)} required minLength={2} maxLength={20000} />
            {fields.body && <span className="error-text">{fields.body}</span>}
          </label>
          {kind !== 'thank_you' && kind !== 'obituary' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="label">Date and time</span>
                  <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                  <span className="hint">Time in {placeName}.</span>
                </label>
                <label>
                  <span className="label">Venue</span>
                  <input className="input" value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={200} placeholder="e.g. Chapel Ridge Funeral Home" />
                </label>
              </div>
              <label>
                <span className="label">Address</span>
                <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={400} />
              </label>
              <label>
                <span className="label">Livestream link</span>
                <input className="input" type="url" value={livestreamUrl} onChange={(e) => setLivestreamUrl(e.target.value)} maxLength={500} placeholder="https://" />
                {fields.livestreamUrl && <span className="error-text">{fields.livestreamUrl}</span>}
              </label>
            </>
          )}
          {error && <p className="error-text">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish the notice'}
            </button>
            <button type="button" className="btn-quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {KINDS.map(([v, l]) => (
            <button key={v} type="button" className="btn-secondary" onClick={() => start(v)}>
              Add {l.split(' (')[0]!.toLowerCase()} notice
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
