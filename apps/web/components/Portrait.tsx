import { initials } from '@/lib/format';

/** A portrait photo, or the person's initials on sandalwood when there is none. */
export function Portrait({
  name,
  url,
  className = '',
  size = 'md',
}: {
  name: string;
  url: string | null | undefined;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const text = size === 'lg' ? 'text-5xl' : size === 'sm' ? 'text-lg' : 'text-3xl';
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos come from the API's storage, already resized
      <img src={url} alt={`Photo of ${name}`} className={`object-cover ${className}`} loading="lazy" decoding="async" />
    );
  }
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-parchment via-sandal to-sandal-deep ${className}`}
      role="img"
      aria-label={name}
    >
      <span className={`font-serif font-medium tracking-wide text-maroon/80 ${text}`}>{initials(name)}</span>
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-gold/15 to-transparent" />
    </div>
  );
}
