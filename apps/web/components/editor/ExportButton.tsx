'use client';

import { useState } from 'react';
import { withBase } from '@/lib/base-path';

/** Downloads everything on the memorial as one JSON file, with links to every photo. */
export function ExportButton({ personId, slug }: { personId: string; slug: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase(`/api/memorials/${personId}/export`), { credentials: 'same-origin', headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error();
      const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-amara-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('The download did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn-secondary" onClick={download} disabled={busy}>
        {busy ? 'Preparing…' : 'Download everything'}
      </button>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
