import type { Metadata } from 'next';
import { TokenAction } from '@/components/checkout/TokenAction';
import { Lamp } from '@/components/Lamp';

export const metadata: Metadata = { title: 'Stop reminders', robots: { index: false } };

export default async function UnsubscribePage(props: PageProps<'/reminders/unsubscribe'>) {
  const { token } = await props.searchParams;
  return (
    <div className="container-page flex max-w-lg flex-col items-center py-14">
      <Lamp className="h-12 w-12" lit={false} />
      <h1 className="mt-3 mb-6 text-3xl">Yearly reminders</h1>
      {typeof token === 'string' ? <TokenAction token={token} action="unsubscribe" /> : <p className="text-ink-soft">This link is not complete. Please use the link in the email.</p>}
    </div>
  );
}
