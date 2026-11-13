import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { WaitForPayment } from '@/components/checkout/WaitForPayment';
import { Lamp } from '@/components/Lamp';
import { api, currentUser } from '@/lib/api';
import type { OrderSummary } from '@/lib/types';

export const metadata: Metadata = { title: 'Thank you', robots: { index: false } };

export default async function CheckoutCompletePage(props: PageProps<'/checkout/complete'>) {
  const { order: id } = await props.searchParams;
  if (typeof id !== 'string') redirect('/');
  if (!(await currentUser())) redirect(`/signin?next=${encodeURIComponent(`/checkout/complete?order=${id}`)}`);
  const order = await api<OrderSummary>(`/payments/orders/${encodeURIComponent(id)}`);
  const paid = order.status === 'paid';
  const pooja = order.product === 'pooja_booking';

  return (
    <div className="container-page flex max-w-lg flex-col items-center py-14 text-center sm:py-20">
      <Lamp className="h-14 w-14" flicker={paid} />
      {paid ? (
        <>
          <h1 className="mt-4 text-3xl">Thank you</h1>
          <p className="mt-2 text-ink-soft">{order.description}</p>
          <p className="mt-1 text-sm text-ink-faint">Paid {order.amount}. We have emailed you a confirmation.</p>
          <p className="mt-6 text-ink-soft">
            {pooja
              ? 'We will arrange the pooja with the temple and write to you when it is confirmed, and again with photos when it is done.'
              : 'The memorial is now kept in the Amara archive for a hundred years.'}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {pooja && order.bookingReference && (
              <Link href={`/pooja/bookings/${order.bookingReference}`} className="btn-primary">
                See the booking
              </Link>
            )}
            {order.memorial && (
              <Link href={`/m/${order.memorial.slug}`} className={pooja ? 'btn-secondary' : 'btn-primary'}>
                Back to {order.memorial.fullName}&apos;s memorial
              </Link>
            )}
          </div>
        </>
      ) : order.status === 'pending' ? (
        <>
          <h1 className="mt-4 text-3xl">Almost done</h1>
          <p className="mt-2 mb-4 text-ink-soft">{order.description}</p>
          <WaitForPayment />
        </>
      ) : (
        <>
          <h1 className="mt-4 text-3xl">The payment did not go through</h1>
          <p className="mt-2 text-ink-soft">Nothing has been charged. You can try again from the memorial.</p>
          {order.memorial && (
            <Link href={`/m/${order.memorial.slug}`} className="btn-primary mt-6">
              Back to the memorial
            </Link>
          )}
        </>
      )}
    </div>
  );
}
