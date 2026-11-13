import Link from 'next/link';
import type { MemorialCard as Card } from '@/lib/types';
import { lifeYears } from '@/lib/format';
import { Portrait } from './Portrait';

export function MemorialCard({ memorial }: { memorial: Card }) {
  return (
    <Link
      href={`/m/${memorial.slug}`}
      className="group card flex flex-col overflow-hidden transition-shadow hover:shadow-md focus-visible:shadow-md"
    >
      <div className="relative aspect-[4/5] overflow-hidden">
        <Portrait name={memorial.fullName} url={memorial.portraitUrl} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
        {memorial.isSample && (
          <span className="absolute top-2 left-2 rounded-full bg-ivory/90 px-2 py-0.5 text-[11px] font-medium text-ink-soft">Sample</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-3.5">
        <h3 className="font-serif text-[17px] leading-snug text-ink group-hover:text-maroon">{memorial.fullName}</h3>
        {memorial.nameTamil && (
          <p lang="ta" className="text-sm text-ink-soft">
            {memorial.nameTamil}
          </p>
        )}
        <p className="mt-auto pt-2 text-xs text-ink-faint">
          {lifeYears(memorial.birthYear, memorial.deathYear)}
          {memorial.deathPlace && ` · ${memorial.deathPlace.name}`}
        </p>
      </div>
    </Link>
  );
}
