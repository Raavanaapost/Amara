'use client';

import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import type { Tribute, TributeCounts } from '@/lib/types';
import { Flower, Lamp } from '../Lamp';
import { useVisitorName } from './useVisitorName';

type Quick = 'lamp' | 'flower';

/** "Light a lamp" and "Lay a flower": one tap once we know the visitor's name. */
export function TributeActions({ personId, counts, firstName }: { personId: string; counts: TributeCounts; firstName: string }) {
  const [name, rememberName] = useVisitorName();
  const [lamps, setLamps] = useState(counts.lamp);
  const [flowers, setFlowers] = useState(counts.flower);
  const [asking, setAsking] = useState<Quick | null>(null);
  const [draft, setDraft] = useState('');
  const [done, setDone] = useState<Quick | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function offer(kind: Quick, authorName: string) {
    setBusy(true);
    setError(null);
    try {
      await call<Tribute>('POST', `/memorials/${personId}/tributes`, { kind, authorName });
      if (kind === 'lamp') setLamps((n) => n + 1);
      else setFlowers((n) => n + 1);
      setDone(kind);
      setAsking(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function start(kind: Quick) {
    if (name.trim().length >= 2) void offer(kind, name.trim());
    else {
      setDraft('');
      setAsking(kind);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => start('lamp')} disabled={busy} className="btn-primary pr-4 pl-3">
          <Lamp className="h-6 w-6" lit flicker={done === 'lamp'} />
          {done === 'lamp' ? 'Lamp lit' : 'Light a lamp'}
          <span className="rounded-full bg-ivory/20 px-2 py-0.5 text-xs tabular-nums">{lamps}</span>
        </button>
        <button type="button" onClick={() => start('flower')} disabled={busy} className="btn-secondary pr-4 pl-3">
          <Flower className="h-5 w-5" />
          {done === 'flower' ? 'Flower laid' : 'Lay a flower'}
          <span className="rounded-full bg-parchment px-2 py-0.5 text-xs tabular-nums">{flowers}</span>
        </button>
      </div>
      {asking && (
        <form
          className="mt-3 flex max-w-md flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim().length < 2) return;
            rememberName(draft.trim());
            void offer(asking, draft.trim());
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="label">Your name, so the family knows who remembered {firstName}</span>
            <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus minLength={2} maxLength={80} required />
          </label>
          <button type="submit" className="btn-primary" disabled={busy}>
            {asking === 'lamp' ? 'Light the lamp' : 'Lay the flower'}
          </button>
        </form>
      )}
      {done && !asking && (
        <p className="mt-2 text-sm text-ink-soft" role="status">
          Thank you{name ? `, ${name}` : ''}. {done === 'lamp' ? 'Your lamp is lit' : 'Your flower is laid'} for {firstName}.
        </p>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
