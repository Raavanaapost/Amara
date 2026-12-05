import Link from 'next/link';
import { Lamp } from './Lamp';
import { HeaderUser } from './HeaderUser';
import { MobileMenu, type NavItem } from './MobileMenu';

const NAV: NavItem[] = [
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
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}
