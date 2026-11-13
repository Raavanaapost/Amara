'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import { formatDate } from '@/lib/format';
import type { Booking, BookingStatus, UploadTarget } from '@/lib/types';
import { uploadFile } from '@/lib/upload';

const STATUSES: BookingStatus[] = ['pending_payment', 'paid', 'confirmed', 'completed', 'cancelled', 'refunded'];

export function BookingAdmin({ booking }: { booking: Booking }) {
  const router = useRouter();
  const [status, setStatus] = useState<BookingStatus>(booking.status);
  const [note, setNote] = useState(booking.adminNote ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await call('PATCH', `/admin/bookings/${booking.id}`, { status, adminNote: note.trim() || undefined });
      setMessage('Saved. The family has been emailed if the status changed.');
      router.refresh();
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function addProof(f: File) {
    setBusy(true);
    setMessage(null);
    try {
      const { mediaId, upload } = await call<{ mediaId: string; upload: UploadTarget }>(
        'POST',
        `/memorials/${booking.memorial.id}/photos/uploads`,
        { contentType: f.type, bytes: f.size, caption: `${booking.package.name}, ${formatDate(booking.requestedDate)}` },
      );
      await uploadFile(upload, f);
      await call('POST', `/photos/${mediaId}/complete`, {});
      await call('POST', `/admin/bookings/${booking.id}/proof`, { mediaId });
      setMessage('Photo added to the booking.');
      router.refresh();
    } catch (e) {
      setMessage(e instanceof Error && !('status' in e) ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input w-auto py-1.5 text-sm" value={status} onChange={(e) => setStatus(e.target.value as BookingStatus)} aria-label="Status">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
        <input className="input min-w-48 flex-1 py-1.5 text-sm" placeholder="Note for the family" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        <button type="button" className="btn-primary px-3 py-1.5" disabled={busy} onClick={save}>
          Save
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5" disabled={busy} onClick={() => file.current?.click()}>
          Add proof photo
        </button>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void addProof(f);
            e.target.value = '';
          }}
        />
      </div>
      {message && <p className="text-xs text-ink-soft">{message}</p>}
    </div>
  );
}

export function ReportActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function set(status: 'resolved' | 'dismissed') {
    setBusy(true);
    try {
      await call('PATCH', `/admin/reports/${id}`, { status });
      router.refresh();
    } catch (e) {
      window.alert(errorMessage(e));
      setBusy(false);
    }
  }
  return (
    <span className="flex gap-2">
      <button type="button" className="btn-secondary px-3 py-1" disabled={busy} onClick={() => set('resolved')}>
        Resolved
      </button>
      <button type="button" className="btn-quiet px-3 py-1" disabled={busy} onClick={() => set('dismissed')}>
        Dismiss
      </button>
    </span>
  );
}

export function RunReminders() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn-secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await call<{ remembrance: number; ancestorDays: number }>('POST', '/admin/reminders/run', {});
            setResult(`Sent ${r.remembrance} remembrance and ${r.ancestorDays} ancestor-day reminders.`);
            router.refresh();
          } catch (e) {
            setResult(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Sending…' : 'Send today’s reminders now'}
      </button>
      {result && <span className="text-sm text-ink-soft">{result}</span>}
    </div>
  );
}
