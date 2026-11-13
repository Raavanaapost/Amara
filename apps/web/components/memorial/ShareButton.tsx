'use client';

import { useState } from 'react';
import { withBase } from '@/lib/base-path';

/** Shares the memorial's link: the phone's share sheet where there is one, else copies it. */
export function ShareButton({ title, url: path }: { title: string; url?: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = path ? new URL(withBase(path), window.location.origin).href : window.location.href.split('#')[0]!;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        // Not allowed here: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('Copy this link to share the memorial', url);
    }
  }
  return (
    <button type="button" onClick={share} className="btn-quiet">
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
        <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}
