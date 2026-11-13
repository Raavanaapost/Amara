import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DemoPayButton } from '@/components/checkout/DemoPayButton';
import { api, currentUser } from '@/lib/api';
import type { OrderSummary } from '@/lib/types';

export const metadata: Metadata = { title: 'Payment', robots: { index: false } };

/** Used while no payment provider is set up: shows what would be paid, and completes the order without taking money. */
export default async function DemoCheckoutPage(props: PageProps<'/checkout/demo'>) {
  const { order: id } = await props.searchParams;
  if (typeof id !== 'string') redirect('/');
  if (!(await currentUser())) redirect(`/signin?next=${encodeURIComponent(`/checkout/demo?order=${id}`)}`);
  const order = await api<OrderSummary>(`/payments/orders/${encodeURIComponent(id)}`);
  if (order.status === 'paid') redirect(`/checkout/complete?order=${order.id}`);

  return (
    <div className="container-page max-w-lg py-12 sm:py-16">
      <h1 className="text-3xl">Payment</h1>
      <div className="card mt-6 p-6">
        <p className="text-sm text-ink-faint">You are paying for</p>
        <p className="mt-1 font-medium">{order.description}</p>
        <p className="mt-4 font-serif text-3xl text-maroon">{order.amount}</p>
        <div className="mt-6 rounded-xl border border-flame/50 bg-flame/10 p-4 text-sm">
          <p className="font-medium">Demo payments</p>
          <p className="mt-1 text-ink-soft">
            This site is not connected to a payment provider yet, so no card is needed and no money is taken. Completing the order works
            exactly as a real payment would.
          </p>
        </div>
        <div className="mt-6">
          <DemoPayButton orderId={order.id} label={`Complete the order · ${order.amount}`} />
        </div>
      </div>
      <p className="mt-4 text-center text-sm">
        <Link href={order.memorial ? `/m/${order.memorial.slug}` : '/'} className="text-ink-soft hover:underline">
          Cancel
        </Link>
      </p>
    </div>
  );
}
