'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/** The card payment is confirmed by the payment provider a moment after the visitor returns; check again for a minute. */
export function WaitForPayment() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 20) return;
    const t = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 3000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return (
    <p className="text-sm text-ink-soft" role="status">
      {tries < 20 ? 'Waiting for the payment to be confirmed…' : 'This is taking longer than usual. We will email you as soon as the payment is confirmed.'}
    </p>
  );
}
