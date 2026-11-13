import { withBase } from '@/lib/base-path';

export function SearchBox({ defaultValue = '', autoFocus = false, size = 'lg' }: { defaultValue?: string; autoFocus?: boolean; size?: 'md' | 'lg' }) {
  return (
    <form action={withBase('/search')} method="get" role="search" className="relative w-full">
      <label htmlFor="q" className="sr-only">
        Search by name
      </label>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-ink-faint" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder="Search by name, in English or Tamil"
        className={`input rounded-full pr-28 pl-11 shadow-sm ${size === 'lg' ? 'py-3.5 text-base' : ''}`}
        minLength={2}
        required
      />
      <button type="submit" className="btn-primary absolute top-1/2 right-1.5 -translate-y-1/2 px-4 py-2">
        Search
      </button>
    </form>
  );
}
