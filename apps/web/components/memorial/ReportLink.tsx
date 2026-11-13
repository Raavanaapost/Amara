'use client';

import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';

/** Lets anyone tell the Amara team about a memorial that is wrong or hurtful. */
export function ReportLink({ targetType, targetId, label = 'Report a problem with this memorial' }: { targetType: 'memorial' | 'tribute' | 'photo'; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (sent) return <p className="text-sm text-ink-soft">Thank you. The Amara team will look at it.</p>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-ink-faint underline hover:text-maroon">
        {label}
      </button>
    );
  }
  return (
    <form
      className="card grid max-w-lg gap-3 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await call('POST', '/reports', { targetType, targetId, reason, email: email || undefined });
          setSent(true);
        } catch (err) {
          setError(errorMessage(err));
        }
      }}
    >
      <label>
        <span className="label">What is wrong?</span>
        <textarea className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={2000} />
      </label>
      <label>
        <span className="label">
          Your email <span className="font-normal text-ink-faint">(optional, if you would like a reply)</span>
        </span>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary">
          Send to the Amara team
        </button>
        <button type="button" className="btn-quiet" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}
