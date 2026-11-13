'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn-secondary"
      onClick={async () => {
        await call('POST', '/auth/logout').catch(() => undefined);
        router.push('/');
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}

export function StopReminderButton({ token, name }: { token: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="text-sm text-ink-faint hover:text-maroon hover:underline disabled:opacity-50"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(`Stop the yearly reminders for ${name}?`)) return;
        setBusy(true);
        try {
          await call('POST', '/reminders/unsubscribe', { token });
          router.refresh();
        } catch (e) {
          window.alert(errorMessage(e));
          setBusy(false);
        }
      }}
    >
      Stop
    </button>
  );
}
