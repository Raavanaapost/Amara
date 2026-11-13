import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/AuthForm';
import { Lamp } from '@/components/Lamp';
import { currentUser } from '@/lib/api';
import { safeNext } from '@/lib/next-path';

export const metadata: Metadata = { title: 'Create an account', robots: { index: false } };

export default async function SignUpPage(props: PageProps<'/signup'>) {
  const next = safeNext((await props.searchParams).next, '/memorials/new');
  if (await currentUser()) redirect(next);
  return (
    <div className="container-page grid max-w-md justify-items-center py-14">
      <Lamp className="h-12 w-12" />
      <h1 className="mt-3 text-3xl">Create your account</h1>
      <p className="mt-1 mb-6 text-center text-ink-soft">
        An account lets you make a memorial, look after it for your family and book poojas in their name.
      </p>
      <div className="w-full">
        <AuthForm mode="signup" next={next} />
      </div>
      <p className="mt-4 text-center text-xs text-ink-faint">
        We only use your email for your account, reminders you ask for and receipts. See <Link href="/privacy" className="underline">privacy and care</Link>.
      </p>
    </div>
  );
}
