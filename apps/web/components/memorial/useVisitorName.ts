'use client';

import { useEffect, useState } from 'react';
import { call } from '@/lib/client';
import type { SessionUser } from '@/lib/types';

const KEY = 'amara-visitor-name';

/** The name a visitor signs tributes with: their account name, or the one they typed last time. */
export function useVisitorName(): [string, (name: string) => void, boolean] {
  const [name, setName] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      if (saved) setName(saved);
    } catch {
      // Storage can be unavailable (private windows); the visitor just types their name.
    }
    call<{ user: SessionUser | null }>('GET', '/auth/me')
      .then(({ user }) => {
        if (user) {
          setSignedIn(true);
          setName((current) => current || user.displayName);
        }
      })
      .catch(() => undefined);
  }, []);
  const remember = (value: string) => {
    setName(value);
    try {
      window.localStorage.setItem(KEY, value);
    } catch {
      // Not remembered; that is fine.
    }
  };
  return [name, remember, signedIn];
}
