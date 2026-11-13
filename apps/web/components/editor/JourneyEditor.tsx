'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { LifeEvent, Place } from '@/lib/types';
import { PlacePicker } from '../forms/PlacePicker';

const KINDS: [LifeEvent['kind'], string][] = [
  ['lived', 'Lived'],
  ['studied', 'Studied'],
  ['worked', 'Worked'],
  ['married', 'Married'],
  ['migrated', 'Moved'],
  ['other', 'Something else'],
];

interface Draft {
  kind: LifeEvent['kind'];
  title: string;
  place: Place | null;
  year: string;
  story: string;
}

const EMPTY: Draft = { kind: 'lived', title: '', place: null, year: '', story: '' };

function draftOf(e: LifeEvent): Draft {
  return { kind: e.kind, title: e.title, place: e.place, year: e.year ? String(e.year) : '', story: e.story ?? '' };
}

function payload(d: Draft) {
  const year = d.year ? Number(d.year) : null;
  return { kind: d.kind, title: d.title.trim(), placeId: d.place?.id ?? null, year, story: d.story.trim() || null, sortOrder: year ?? 0 };
}

function EventForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: {
  initial: Draft;
  submitLabel: string;
  onSubmit: (d: Draft) => Promise<void>;
  onCancel?: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError) setFields(e.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => onSubmit(d));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_7rem]">
        <label>
          <span className="label">What happened</span>
          <select className="input" value={d.kind} onChange={(e) => set('kind', e.target.value as Draft['kind'])}>
            {KINDS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">In a few words</span>
          <input className="input" value={d.title} onChange={(e) => set('title', e.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Moved to Toronto with the family" />
          {fields.title && <span className="error-text">{fields.title}</span>}
        </label>
        <label>
          <span className="label">Year</span>
          <input className="input" inputMode="numeric" value={d.year} onChange={(e) => set('year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="1987" />
          {fields.year && <span className="error-text">{fields.year}</span>}
        </label>
      </div>
      <PlacePicker label="Where" value={d.place} onChange={(p) => set('place', p)} allowAdd hint="Only events with a place appear on the journey map." />
      <label>
        <span className="label">
          The story <span className="font-normal text-ink-faint">(optional)</span>
        </span>
        <textarea className="input min-h-20" value={d.story} onChange={(e) => set('story', e.target.value)} maxLength={5000} placeholder="e.g. Two suitcases and a box of books." />
      </label>
      {error && <p className="error-text">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="ml-auto text-sm text-ink-faint hover:text-maroon hover:underline"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Remove this from the journey?')) void run(onDelete);
            }}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

export function JourneyEditor({ personId, events, bornIn, diedIn }: { personId: string; events: LifeEvent[]; bornIn: string | null; diedIn: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(events.length === 0);
  const sorted = [...events].sort((a, b) => a.sortOrder - b.sortOrder || (a.year ?? 0) - (b.year ?? 0));

  return (
    <div className="grid gap-4">
      <ol className="grid gap-3">
        <li className="flex gap-3 text-sm text-ink-faint">
          <span className="w-12 shrink-0 text-right">Start</span>
          <span>{bornIn ? `Born in ${bornIn}` : 'Add their place of birth in the details above to start the journey there.'}</span>
        </li>
        {sorted.map((e) => (
          <li key={e.id} className="card p-4">
            {editing === e.id ? (
              <EventForm
                initial={draftOf(e)}
                submitLabel="Save"
                onCancel={() => setEditing(null)}
                onSubmit={async (d) => {
                  await call('PATCH', `/life-events/${e.id}`, payload(d));
                  setEditing(null);
                  router.refresh();
                }}
                onDelete={async () => {
                  await call('DELETE', `/life-events/${e.id}`);
                  setEditing(null);
                  router.refresh();
                }}
              />
            ) : (
              <div className="flex items-start gap-3">
                <span className="w-12 shrink-0 pt-0.5 text-right text-sm text-ink-faint">{e.year ?? '—'}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{e.title}</p>
                  <p className="text-sm text-ink-soft">{e.place ? e.place.label : 'No place yet, so not on the map'}</p>
                  {e.story && <p className="mt-1 text-sm text-ink-soft italic">{e.story}</p>}
                </div>
                <button type="button" className="text-sm font-medium text-maroon hover:underline" onClick={() => setEditing(e.id)}>
                  Edit
                </button>
              </div>
            )}
          </li>
        ))}
        <li className="flex gap-3 text-sm text-ink-faint">
          <span className="w-12 shrink-0 text-right">End</span>
          <span>{diedIn ? `Passed away in ${diedIn}, then their resting place` : 'Add the place of passing in the details above.'}</span>
        </li>
      </ol>
      {adding ? (
        <div className="card p-4">
          <p className="mb-3 font-medium">Add a step in their life</p>
          <EventForm
            initial={EMPTY}
            submitLabel="Add to the journey"
            onCancel={events.length > 0 ? () => setAdding(false) : undefined}
            onSubmit={async (d) => {
              await call('POST', `/memorials/${personId}/life-events`, payload(d));
              setAdding(false);
              router.refresh();
            }}
          />
        </div>
      ) : (
        <button type="button" className="btn-secondary justify-self-start" onClick={() => setAdding(true)}>
          Add a step in their life
        </button>
      )}
    </div>
  );
}
