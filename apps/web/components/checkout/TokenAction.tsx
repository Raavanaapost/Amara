'use client';

import Link from 'next/link';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import { formatDate } from '@/lib/format';

interface Result {
  slug: string;
  fullName: string;
  nextDate?: string | null;
}

/**
 * Confirms or stops reminders from an email link. It waits for a press, so
 * a mail scanner opening the link cannot change anything.
 */
export function TokenAction({ token, action }: { token: string; action: 'confirm' | 'unsubscribe' }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(await call<Result>('POST', `/reminders/${action}`, { token }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="card p-6 text-center" role="status">
        {action === 'confirm' ? (
          <>
            <p className="font-serif text-2xl">You will be reminded every year</p>
            <p className="mt-2 text-ink-soft">
              We will write before {result.fullName}&apos;s day of remembrance
              {result.nextDate ? `, next on ${formatDate(result.nextDate)}` : ''}.
            </p>
          </>
        ) : (
          <>
            <p className="font-serif text-2xl">Reminders stopped</p>
            <p className="mt-2 text-ink-soft">You will not get any more reminders for {result.fullName}.</p>
          </>
        )}
        <Link href={`/m/${result.slug}`} className="btn-primary mt-6">
          Go to {result.fullName}&apos;s memorial
        </Link>
      </div>
    );
  }

  return (
    <div className="card p-6 text-center">
      <p className="text-ink-soft">
        {action === 'confirm' ? 'Please confirm that you would like yearly reminders.' : 'Stop the yearly reminders for this memorial?'}
      </p>
      <button type="button" className="btn-primary mt-5" onClick={run} disabled={busy}>
        {busy ? 'One moment…' : action === 'confirm' ? 'Yes, remind me every year' : 'Stop the reminders'}
      </button>
      {error && <p className="error-text mt-3">{error}</p>}
    </div>
  );
}
