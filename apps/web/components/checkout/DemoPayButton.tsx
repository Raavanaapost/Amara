'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';

export function DemoPayButton({ orderId, label }: { orderId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid gap-2">
      <button
        type="button"
        className="btn-primary w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await call('POST', `/payments/orders/${orderId}/demo-complete`);
            router.push(`/checkout/complete?order=${orderId}`);
          } catch (e) {
            setError(errorMessage(e));
            setBusy(false);
          }
        }}
      >
        {busy ? 'Completing…' : label}
      </button>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}
