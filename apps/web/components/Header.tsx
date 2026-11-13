import Link from 'next/link';
import { Lamp } from './Lamp';
import { HeaderUser } from './HeaderUser';

const NAV = [
  { href: '/search', label: 'Find someone' },
  { href: '/thithi', label: 'Thithi calculator' },
  { href: '/pooja', label: 'Poojas' },
  { href: '/archive', label: 'Archive' },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-sandal/80 bg-ivory/90 backdrop-blur supports-[backdrop-filter]:bg-ivory/75">
      <div className="container-page flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2 text-maroon" aria-label="Amara, home">
          <Lamp className="h-9 w-9" />
          <span className="font-serif text-2xl font-semibold tracking-tight">Amara</span>
        </Link>
        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-full px-3 py-2 text-sm text-ink-soft hover:bg-parchment hover:text-maroon">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <HeaderUser />
          <details className="relative md:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full hover:bg-parchment" aria-label="Menu">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </summary>
            <nav aria-label="Main" className="card absolute right-0 mt-2 flex w-56 flex-col p-2">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2 text-sm hover:bg-parchment">
                  {item.label}
                </Link>
              ))}
              <Link href="/memorials/new" className="rounded-lg px-3 py-2 text-sm font-medium text-maroon hover:bg-parchment">
                Create a memorial
              </Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
