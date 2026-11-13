'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import type { Memorial } from '@/lib/types';
import { DetailsFields } from './DetailsFields';
import { detailsOf, detailsPayload } from './details';
import { SavedNote, useSaved } from './Saved';

export function DetailsEditor({ memorial }: { memorial: Memorial }) {
  const router = useRouter();
  const [details, setDetails] = useState(() => detailsOf(memorial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, markSaved] = useSaved();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!details.deathDate) {
      setFields({ deathDate: 'Please enter at least the year they passed away' });
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await call('PATCH', `/memorials/${memorial.id}`, detailsPayload(details, 'update'));
      markSaved();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-6">
      <DetailsFields value={details} onChange={setDetails} errors={fields} />
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t border-sandal bg-ivory/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save details'}
        </button>
        <SavedNote show={saved} />
      </div>
    </form>
  );
}
