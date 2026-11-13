'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { Memorial } from '@/lib/types';
import { CauseFields, causePayload, EMPTY_CAUSE, type Cause } from './CauseFields';

export function CauseEditor({ personId, current }: { personId: string; current: Memorial['causeOfDeath'] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [cause, setCause] = useState<Cause>(
    current ? { category: current.category, detail: current.detail ?? '', visibility: current.visibility === 'public' ? 'public' : 'private', consent: false } : EMPTY_CAUSE,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await action();
      setEditing(false);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiError) setFields(e.fields);
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <p className="min-w-0 flex-1 text-sm">
          {current ? (
            <>
              <span className="font-medium">{current.label}</span>
              {current.detail && <span className="text-ink-soft"> · {current.detail}</span>}
              <span className="block text-xs text-ink-faint">
                {current.visibility === 'public' ? 'Shown to everyone who visits.' : 'Only the people who manage this memorial can see it.'}
              </span>
            </>
          ) : (
            <span className="text-ink-soft">Not recorded. This is entirely optional.</span>
          )}
        </p>
        <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
          {current ? 'Change' : 'Record it'}
        </button>
        {current && (
          <button
            type="button"
            className="text-sm text-ink-faint hover:text-maroon hover:underline"
            disabled={busy}
            onClick={() => window.confirm('Remove the cause of death from this memorial?') && void run(() => call('DELETE', `/memorials/${personId}/cause-of-death`))}
          >
            Remove
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      className="card grid gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => call('PUT', `/memorials/${personId}/cause-of-death`, causePayload(cause)));
      }}
    >
      <CauseFields value={cause} onChange={setCause} errors={fields} />
      {error && <p className="error-text">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy || !cause.category}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn-quiet" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
