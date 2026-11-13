'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { Tribute } from '@/lib/types';
import { useVisitorName } from './useVisitorName';

export function TributeForm({ personId, firstName }: { personId: string; firstName: string }) {
  const router = useRouter();
  const [name, rememberName, signedIn] = useVisitorName();
  const [relationship, setRelationship] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Tribute | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const tribute = await call<Tribute>('POST', `/memorials/${personId}/tributes`, {
        kind: 'message',
        authorName: name.trim(),
        relationship: relationship.trim() || undefined,
        body: body.trim(),
      });
      rememberName(name.trim());
      setResult(tribute);
      setBody('');
      if (tribute.status === 'published') router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="card p-5" role="status">
        <p className="font-serif text-lg">Thank you for remembering {firstName}.</p>
        <p className="mt-1 text-sm text-ink-soft">
          {result.status === 'published'
            ? 'Your message is on the memorial now.'
            : 'Your message will appear once the family has seen it.'}
        </p>
        <button type="button" className="btn-quiet mt-2 px-0" onClick={() => setResult(null)}>
          Write another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Your name</span>
          <input className="input" value={name} onChange={(e) => rememberName(e.target.value)} required minLength={2} maxLength={80} />
          {fields.authorName && <span className="error-text">{fields.authorName}</span>}
        </label>
        <label>
          <span className="label">
            How you knew {firstName} <span className="font-normal text-ink-faint">(optional)</span>
          </span>
          <input className="input" value={relationship} onChange={(e) => setRelationship(e.target.value)} maxLength={120} placeholder="Nephew, neighbour, student…" />
        </label>
      </div>
      <label>
        <span className="label">Your message</span>
        <textarea className="input min-h-28" value={body} onChange={(e) => setBody(e.target.value)} required minLength={2} maxLength={4000} lang="" placeholder="A memory, a prayer, a few words. Tamil or English." />
        {fields.body && <span className="error-text">{fields.body}</span>}
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-faint">
          {signedIn ? 'Your message appears straight away.' : 'Messages from visitors who are not signed in appear once the family has seen them.'}
        </p>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Sending…' : 'Share your message'}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}
