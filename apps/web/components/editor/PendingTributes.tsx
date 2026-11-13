'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import { relativeTime } from '@/lib/format';
import type { Tribute } from '@/lib/types';

export function PendingTributes({ tributes }: { tributes: Tribute[] }) {
  const router = useRouter();
  const [done, setDone] = useState<Record<string, 'approved' | 'hidden'>>({});
  const [error, setError] = useState<string | null>(null);

  async function moderate(t: Tribute, action: 'approve' | 'hide') {
    setError(null);
    try {
      await call('POST', `/tributes/${t.id}/${action}`);
      setDone((d) => ({ ...d, [t.id]: action === 'approve' ? 'approved' : 'hidden' }));
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  if (tributes.length === 0) return <p className="text-sm text-ink-faint">Nothing waiting. Messages from visitors who are not signed in will appear here first.</p>;
  return (
    <div className="grid gap-3">
      {error && <p className="error-text">{error}</p>}
      <ul className="grid gap-3">
        {tributes.map((t) => (
          <li key={t.id} className="card p-4">
            <p className="whitespace-pre-line">{t.body || (t.kind === 'lamp' ? 'Lit a lamp' : 'Laid a flower')}</p>
            <p className="mt-1 text-sm text-ink-faint">
              {t.authorName}
              {t.relationship && `, ${t.relationship}`} · {relativeTime(t.createdAt)}
            </p>
            <div className="mt-3 flex gap-2">
              {done[t.id] ? (
                <span className="text-sm font-medium text-leaf">{done[t.id] === 'approved' ? 'Published' : 'Hidden'}</span>
              ) : (
                <>
                  <button type="button" className="btn-primary" onClick={() => moderate(t, 'approve')}>
                    Publish
                  </button>
                  <button type="button" className="btn-quiet" onClick={() => moderate(t, 'hide')}>
                    Hide
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
