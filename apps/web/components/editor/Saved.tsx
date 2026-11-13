'use client';

import { useEffect, useState } from 'react';

/** A short "Saved" note that fades after a few seconds. */
export function useSaved(): [boolean, () => void] {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!at) return;
    const t = setTimeout(() => setAt(0), 3000);
    return () => clearTimeout(t);
  }, [at]);
  return [at > 0, () => setAt(Date.now())];
}

export function SavedNote({ show, text = 'Saved' }: { show: boolean; text?: string }) {
  return (
    <span role="status" className={`text-sm font-medium text-leaf transition-opacity ${show ? 'opacity-100' : 'opacity-0'}`}>
      {show ? `✓ ${text}` : ''}
    </span>
  );
}

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-sandal pt-10" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-2xl">
        {title}
      </h2>
      {intro && <p className="mt-1 max-w-2xl text-ink-soft">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}
