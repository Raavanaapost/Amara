import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/AuthForm';
import { Lamp } from '@/components/Lamp';
import { currentUser } from '@/lib/api';
import { safeNext } from '@/lib/next-path';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage(props: PageProps<'/signin'>) {
  const next = safeNext((await props.searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <div className="container-page grid max-w-md justify-items-center py-14">
      <Lamp className="h-12 w-12" />
      <h1 className="mt-3 text-3xl">Welcome back</h1>
      <p className="mt-1 mb-6 text-center text-ink-soft">Sign in to look after the memorials you keep.</p>
      <div className="w-full">
        <AuthForm mode="signin" next={next} />
      </div>
    </div>
  );
}
