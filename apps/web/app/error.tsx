'use client';

import { Lamp } from '@/components/Lamp';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-page flex max-w-xl flex-col items-center py-16 text-center sm:py-24">
      <Lamp className="h-14 w-14" lit={false} />
      <h1 className="mt-4 text-3xl">Something went wrong</h1>
      <p className="mt-2 text-ink-soft">Please try again in a moment. Nothing you saved has been lost.</p>
      <button type="button" className="btn-primary mt-6" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
