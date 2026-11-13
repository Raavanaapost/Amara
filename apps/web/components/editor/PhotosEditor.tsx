'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import type { Photo, UploadTarget } from '@/lib/types';
import { uploadFile } from '@/lib/upload';

interface Upload {
  key: string;
  name: string;
  progress: number;
  error?: string;
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function PhotoCard({ photo, isPortrait, name }: { photo: Photo; isPortrait: boolean; name: string }) {
  const router = useRouter();
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [year, setYear] = useState(photo.takenYear ? String(photo.takenYear) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await call('PATCH', `/photos/${photo.id}`, body);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveText() {
    const takenYear = year ? Number(year) : null;
    if (caption === (photo.caption ?? '') && takenYear === photo.takenYear) return;
    await patch({ caption: caption.trim() || null, takenYear });
  }

  async function remove() {
    if (!window.confirm(`Remove this photo from ${name}'s memorial?`)) return;
    setBusy(true);
    try {
      await call('DELETE', `/photos/${photo.id}`);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <li className="card overflow-hidden">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- resized by the API */}
        <img src={photo.thumbUrl || photo.mediumUrl} alt={photo.caption ?? ''} className="aspect-square w-full bg-parchment object-cover" />
        {isPortrait && <span className="absolute top-2 left-2 rounded-full bg-maroon px-2 py-0.5 text-xs font-medium text-ivory">Portrait</span>}
      </div>
      <div className="grid gap-2 p-3">
        <input className="input py-1.5 text-sm" value={caption} onChange={(e) => setCaption(e.target.value)} onBlur={saveText} placeholder="Caption" maxLength={500} aria-label="Caption" />
        <input
          className="input py-1.5 text-sm"
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onBlur={saveText}
          placeholder="Year taken"
          inputMode="numeric"
          aria-label="Year taken"
        />
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {!isPortrait && (
            <button type="button" className="font-medium text-maroon hover:underline disabled:opacity-50" disabled={busy} onClick={() => patch({ isPortrait: true })}>
              Use as portrait
            </button>
          )}
          <button type="button" className="text-ink-faint hover:text-maroon hover:underline disabled:opacity-50" disabled={busy} onClick={remove}>
            Remove
          </button>
        </div>
        {error && <p className="error-text">{error}</p>}
      </div>
    </li>
  );
}

export function PhotosEditor({ personId, photos, portraitId, name }: { personId: string; photos: Photo[]; portraitId: string | null; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);

  async function uploadAll(files: File[]) {
    const queue = files.map((f, i) => ({ file: f, key: `${Date.now()}-${i}` }));
    setUploads((u) => [...u, ...queue.map(({ file, key }) => ({ key, name: file.name, progress: 0 }))]);
    const update = (key: string, patch: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...patch } : x)));
    for (const { file, key } of queue) {
      try {
        if (!TYPES.includes(file.type)) throw new Error('Please choose a JPEG, PNG or WebP photo. iPhone photos can be shared as JPEG.');
        const { mediaId, upload } = await call<{ mediaId: string; upload: UploadTarget }>(
          'POST',
          `/memorials/${personId}/photos/uploads`,
          { contentType: file.type, bytes: file.size },
        );
        await uploadFile(upload, file, (p) => update(key, { progress: p * 0.9 }));
        await call('POST', `/photos/${mediaId}/complete`, {});
        update(key, { progress: 1 });
        setUploads((u) => u.filter((x) => x.key !== key));
        router.refresh();
      } catch (e) {
        update(key, { error: e instanceof Error && !('status' in e) ? e.message : errorMessage(e) });
      }
    }
  }

  return (
    <div className="grid gap-5">
      <div
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? 'border-maroon bg-parchment' : 'border-sandal-deep bg-white/60'}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void uploadAll(Array.from(e.dataTransfer.files));
        }}
      >
        <p className="font-medium">Add photos of {name}</p>
        <p className="mt-1 text-sm text-ink-soft">Drag photos here, or choose them. JPEG, PNG or WebP, up to 25 MB each.</p>
        <button type="button" className="btn-secondary mt-4" onClick={() => input.current?.click()}>
          Choose photos
        </button>
        <input
          ref={input}
          type="file"
          accept={TYPES.join(',')}
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) void uploadAll(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
      </div>
      {uploads.length > 0 && (
        <ul className="grid gap-2" aria-live="polite">
          {uploads.map((u) => (
            <li key={u.key} className="card flex items-center gap-3 p-3 text-sm">
              <span className="min-w-0 flex-1 truncate">{u.name}</span>
              {u.error ? (
                <>
                  <span className="error-text mt-0">{u.error}</span>
                  <button type="button" className="text-ink-faint hover:underline" onClick={() => setUploads((x) => x.filter((y) => y.key !== u.key))}>
                    Dismiss
                  </button>
                </>
              ) : (
                <span className="h-2 w-32 overflow-hidden rounded-full bg-sandal">
                  <span className="block h-full bg-maroon transition-all" style={{ width: `${Math.round(u.progress * 100)}%` }} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {photos.length > 0 ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p) => (
            <PhotoCard key={p.id} photo={p} isPortrait={p.id === portraitId} name={name} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-faint">No photos yet. The first photo you add becomes the portrait.</p>
      )}
    </div>
  );
}
