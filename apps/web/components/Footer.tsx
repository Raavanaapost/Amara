import Link from 'next/link';
import { Lamp } from './Lamp';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-sandal bg-parchment/60">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2 text-maroon">
            <Lamp className="h-8 w-8" lit={false} />
            <span className="font-serif text-xl font-semibold">Amara</span>
          </div>
          <p className="mt-3 max-w-sm font-serif text-lg text-ink">Remembered every year, kept for a hundred.</p>
          <p className="mt-2 max-w-sm text-sm text-ink-soft">
            Memorials for Tamil families everywhere: their stories and photos, the journey from home, and the thivasam every year.
          </p>
        </div>
        <nav aria-label="Amara" className="grid content-start gap-2 text-sm">
          <Link href="/memorials/new" className="text-ink-soft hover:text-maroon">Create a memorial</Link>
          <Link href="/search" className="text-ink-soft hover:text-maroon">Find someone</Link>
          <Link href="/thithi" className="text-ink-soft hover:text-maroon">Thithi calculator</Link>
          <Link href="/pooja" className="text-ink-soft hover:text-maroon">Book a pooja</Link>
          <Link href="/archive" className="text-ink-soft hover:text-maroon">The 100-year archive</Link>
        </nav>
        <div className="grid content-start gap-2 text-sm">
          <Link href="/privacy" className="text-ink-soft hover:text-maroon">Privacy and care</Link>
          <p className="text-xs leading-relaxed text-ink-faint">
            Place names from <a className="underline" href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0). Country shapes from{' '}
            <a className="underline" href="https://www.naturalearthdata.com/">Natural Earth</a>. Remembrance dates are worked out with the
            Thirukanitha method; please confirm them with your family priest.
          </p>
        </div>
      </div>
    </footer>
  );
}
