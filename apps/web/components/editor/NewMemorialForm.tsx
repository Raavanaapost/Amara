'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import { CauseFields, causePayload, EMPTY_CAUSE } from './CauseFields';
import { DetailsFields } from './DetailsFields';
import { detailsPayload, EMPTY_DETAILS } from './details';

export function NewMemorialForm() {
  const router = useRouter();
  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [obituary, setObituary] = useState('');
  const [withCause, setWithCause] = useState(false);
  const [cause, setCause] = useState(EMPTY_CAUSE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!details.deathDate) {
      setFields({ deathDate: 'Please enter at least the year they passed away' });
      setError('Please check the highlighted fields.');
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const { slug } = await call<{ id: string; slug: string }>('POST', '/memorials', {
        ...detailsPayload(details, 'create'),
        obituary: obituary.trim() || undefined,
        causeOfDeath: withCause && cause.category ? causePayload(cause) : undefined,
      });
      router.push(`/m/${slug}/edit?created=1`);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-8">
      <DetailsFields value={details} onChange={setDetails} errors={fields} />

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">Obituary notice</legend>
        <label>
          <span className="label">
            The notice the family shared <span className="font-normal text-ink-faint">(optional)</span>
          </span>
          <textarea
            className="input min-h-32"
            value={obituary}
            onChange={(e) => setObituary(e.target.value)}
            maxLength={20000}
            placeholder="e.g. Mr Kanagaratnam Sivapalan of Valvettithurai and Toronto passed away peacefully on…"
          />
          <span className="hint">You can add funeral details, the 31st day remembrance and a thank-you notice later.</span>
        </label>
      </fieldset>

      <fieldset className="card grid gap-4 p-5">
        <legend className="sr-only">Cause of death</legend>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 accent-maroon" checked={withCause} onChange={(e) => setWithCause(e.target.checked)} />
          <span>
            <span className="block font-medium">Record the cause of death</span>
            <span className="block text-sm text-ink-soft">
              Optional and private unless you choose otherwise. Some families like to keep it for health history.
            </span>
          </span>
        </label>
        {withCause && <CauseFields value={cause} onChange={setCause} errors={fields} />}
      </fieldset>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Creating…' : 'Create the memorial'}
        </button>
        <span className="text-sm text-ink-faint">Next, you can add photos and their life journey.</span>
      </div>
    </form>
  );
}
