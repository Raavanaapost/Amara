import Link from 'next/link';
import { Lamp } from '@/components/Lamp';
import { SearchBox } from '@/components/SearchBox';

export default function NotFound() {
  return (
    <div className="container-page flex max-w-xl flex-col items-center py-16 text-center sm:py-24">
      <Lamp className="h-14 w-14" lit={false} />
      <h1 className="mt-4 text-3xl">We could not find that page</h1>
      <p className="mt-2 text-ink-soft">The memorial may have moved, or the link may be incomplete. Try searching for their name.</p>
      <div className="mt-6 w-full">
        <SearchBox size="md" />
      </div>
      <Link href="/" className="mt-6 text-sm text-maroon hover:underline">
        Go to the home page
      </Link>
    </div>
  );
}
