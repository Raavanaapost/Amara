import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Lamp } from '@/components/Lamp';
import { ThithiCalculator } from '@/components/thithi/ThithiCalculator';

export const metadata: Metadata = {
  title: 'Thithi and thivasam calculator',
  description: 'Find the thithi of passing and the thivasam (tithi shraddha) dates for the next ten years, from the date, time and place of death.',
};

export default function ThithiPage() {
  return (
    <div className="container-page max-w-4xl py-10 sm:py-14">
      <div className="mb-8 flex items-start gap-4">
        <Lamp className="h-12 w-12 shrink-0" />
        <div>
          <h1 className="text-3xl sm:text-4xl">When is the thivasam?</h1>
          <p className="mt-2 max-w-2xl text-ink-soft">
            The thivasam falls each year on the thithi of passing, in the Tamil month they passed away. Enter the date, time and place, and we
            will work out the thithi and the dates for the next ten years.
          </p>
        </div>
      </div>
      <Suspense>
        <ThithiCalculator />
      </Suspense>

      <section className="mt-16 grid gap-6 border-t border-sandal pt-10 text-ink-soft sm:grid-cols-2">
        <div>
          <h2 className="text-xl text-ink">How it is worked out</h2>
          <p className="mt-2">
            A thithi is a lunar day: the time the moon takes to move 12° further from the sun. We find the thithi at the moment of passing,
            and the Tamil solar month it fell in. Each year, the thivasam is the day in that month when the same thithi is current in the
            afternoon (aparahna), at the place where the family keeps it.
          </p>
        </div>
        <div>
          <h2 className="text-xl text-ink">Check with your priest</h2>
          <p className="mt-2">
            We use the modern Thirukanitha calculation. Many temples and almanacs in Sri Lanka and Tamil Nadu follow the older Vakya
            panchangam, which can put the thithi a day earlier or later. When the thithi falls twice in a month, families differ on which
            day to keep. Your priest&apos;s date is always the one to follow.
          </p>
        </div>
      </section>
    </div>
  );
}
