'use client';

import Link from 'next/link';
import { useDropdown } from './useDropdown';

export interface NavItem {
  href: string;
  label: string;
}

/** The main links on phones, behind a menu button. */
export function MobileMenu({ items }: { items: NavItem[] }) {
  const menu = useDropdown();
  return (
    <div ref={menu.rootRef} className="relative md:hidden">
      <button {...menu.button} aria-label="Menu" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-parchment">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path
            d={menu.open ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {menu.open && (
        <nav id={menu.panelId} aria-label="Main" onClick={menu.closeOnLink} className="menu-panel absolute top-full right-0 mt-2 flex w-56 flex-col p-2">
          {items.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2 text-sm hover:bg-parchment">
              {item.label}
            </Link>
          ))}
          <Link href="/memorials/new" className="rounded-lg px-3 py-2 text-sm font-medium text-maroon hover:bg-parchment">
            Create a memorial
          </Link>
        </nav>
      )}
    </div>
  );
}
