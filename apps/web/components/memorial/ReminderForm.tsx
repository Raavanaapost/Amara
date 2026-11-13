'use client';

import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';

export function ReminderForm({ personId, firstName }: { personId: string; firstName: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [ancestorDays, setAncestorDays] = useState(true);
  const [status, setStatus] = useState<'idle' | 'busy' | 'sent' | 'already'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('busy');
    setError(null);
    try {
      const r = await call<{ status: 'confirmation_sent' | 'already_subscribed' }>('POST', `/memorials/${personId}/reminders`, {
        email,
        name: name || undefined,
        includeAncestorDays: ancestorDays,
      });
      setStatus(r.status === 'already_subscribed' ? 'already' : 'sent');
    } catch (err) {
      setError(errorMessage(err));
      setStatus('idle');
    }
  }

  if (status === 'sent') {
    return (
      <p className="rounded-xl bg-parchment p-3 text-sm" role="status">
        Please check your email and confirm. We will then remind you before {firstName}&apos;s day every year.
      </p>
    );
  }
  if (status === 'already') {
    return (
      <p className="rounded-xl bg-parchment p-3 text-sm" role="status">
        You are already getting reminders for {firstName}.
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className="btn-secondary w-full" onClick={() => setOpen(true)}>
        Remind me every year
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="grid gap-3">
      <label>
        <span className="label">Your email</span>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      </label>
      <label>
        <span className="label">
          Your name <span className="font-normal text-ink-faint">(optional)</span>
        </span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </label>
      <label className="flex items-start gap-2 text-sm text-ink-soft">
        <input type="checkbox" className="mt-1 accent-maroon" checked={ancestorDays} onChange={(e) => setAncestorDays(e.target.checked)} />
        Also remind me before Mahalaya, Aadi and Thai Amavasai
      </label>
      <p className="text-xs text-ink-faint">We write 30 days, 7 days and 1 day before. Every email has a link to stop them.</p>
      <button type="submit" className="btn-primary" disabled={status === 'busy'}>
        {status === 'busy' ? 'Sending…' : 'Send me reminders'}
      </button>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}
