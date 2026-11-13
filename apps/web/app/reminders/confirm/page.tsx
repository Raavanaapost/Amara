import type { Metadata } from 'next';
import { TokenAction } from '@/components/checkout/TokenAction';
import { Lamp } from '@/components/Lamp';

export const metadata: Metadata = { title: 'Confirm reminders', robots: { index: false } };

export default async function ConfirmRemindersPage(props: PageProps<'/reminders/confirm'>) {
  const { token } = await props.searchParams;
  return (
    <div className="container-page flex max-w-lg flex-col items-center py-14">
      <Lamp className="h-12 w-12" />
      <h1 className="mt-3 mb-6 text-3xl">Yearly reminders</h1>
      {typeof token === 'string' ? <TokenAction token={token} action="confirm" /> : <p className="text-ink-soft">This link is not complete. Please use the link in the email.</p>}
    </div>
  );
}
