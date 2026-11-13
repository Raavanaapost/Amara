import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Lamp } from '@/components/Lamp';
import { NewMemorialForm } from '@/components/editor/NewMemorialForm';
import { currentUser } from '@/lib/api';

export const metadata: Metadata = { title: 'Create a memorial', robots: { index: false } };

export default async function NewMemorialPage() {
  if (!(await currentUser())) redirect('/signup?next=/memorials/new');
  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <div className="mb-8 flex items-start gap-4">
        <Lamp className="h-12 w-12 shrink-0" />
        <div>
          <h1 className="text-3xl sm:text-4xl">Create a memorial</h1>
          <p className="mt-2 text-ink-soft">
            Start with what you know. Everything can be added to or changed later, and the memorial is free to keep.
          </p>
        </div>
      </div>
      <NewMemorialForm />
    </div>
  );
}
