'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { call } from '@/lib/client';
import type { SessionUser } from '@/lib/types';

/** Sign-in state is read in the browser so that public pages can be cached. */
export function HeaderUser() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let live = true;
    call<{ user: SessionUser | null }>('GET', '/auth/me')
      .then((r) => live && setUser(r.user))
      .catch(() => live && setUser(null));
    return () => {
      live = false;
    };
  }, [pathname]);

  async function signOut() {
    await call('POST', '/auth/logout');
    setUser(null);
    router.push('/');
    router.refresh();
  }

  if (user === undefined) return <div className="h-10 w-40" aria-hidden="true" />;
  return (
    <div className="flex items-center gap-2">
      <Link href="/memorials/new" className="btn-primary hidden sm:inline-flex">
        Create a memorial
      </Link>
      {user ? (
        <details className="relative">
          <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-sandal-deep bg-white/70 pr-3 pl-1 text-sm hover:border-maroon">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sandal font-serif text-maroon">{user.displayName.slice(0, 1)}</span>
            <span className="hidden max-w-32 truncate lg:inline">{user.displayName}</span>
          </summary>
          <div className="card absolute right-0 z-50 mt-2 flex w-52 flex-col p-2 text-sm">
            <Link href="/account" className="rounded-lg px-3 py-2 hover:bg-parchment">
              My memorials
            </Link>
            <Link href="/account#bookings" className="rounded-lg px-3 py-2 hover:bg-parchment">
              Poojas and reminders
            </Link>
            {user.role === 'admin' && (
              <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-parchment">
                Admin
              </Link>
            )}
            <button type="button" onClick={signOut} className="rounded-lg px-3 py-2 text-left text-ink-soft hover:bg-parchment">
              Sign out
            </button>
          </div>
        </details>
      ) : (
        <Link href={`/signin?next=${encodeURIComponent(pathname)}`} className="btn-quiet">
          Sign in
        </Link>
      )}
    </div>
  );
}
