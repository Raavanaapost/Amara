import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy and care',
  description: 'How Amara looks after the memorials, messages and details that families and visitors share.',
};

const SECTIONS: [string, React.ReactNode][] = [
  [
    'What we keep',
    <>
      The memorial itself: the names, dates, places, story, photos and notices the family adds, and the lamps, flowers and messages
      visitors leave. For your account, your name, email and a scrambled form of your password. For pooja bookings, the sankalpam
      details and how to reach you.
    </>,
  ],
  [
    'Cause of death',
    <>
      We never ask for it. If a family chooses to record it, it is private to the people who manage the memorial unless they decide to
      show it, the family is asked to confirm they agree, and the details are stored encrypted.
    </>,
  ],
  [
    'Who can see a memorial',
    <>
      A memorial is public unless the family makes it unlisted, in which case only people with the link can open it, and it is left out
      of the map, search and search engines. Messages from visitors who are not signed in wait for the family to publish them.
    </>,
  ],
  [
    'Emails',
    <>
      We only email you about your account, bookings and payments, and the reminders you ask for. Reminders start only after you
      confirm them by email, and every reminder has a link to stop them.
    </>,
  ],
  [
    'Cookies',
    <>
      One cookie keeps you signed in. There are no advertising or tracking cookies. If you leave a tribute, your name is remembered in
      your own browser so you do not have to type it again.
    </>,
  ],
  [
    'Payments',
    <>Card payments are handled by our payment provider. We never see or store card numbers.</>,
  ],
  [
    'Your copy, and removing things',
    <>
      The family can download everything on a memorial at any time, in an open format. They can change or remove anything they added.
      If something on a memorial is wrong or hurtful, use <span className="font-medium">Report a problem</span> at the foot of the
      memorial and we will look at it.
    </>,
  ],
  [
    'Sample memorials',
    <>
      Memorials marked as samples show how Amara works. The people and their stories are fictional, and they are hidden from search
      engines.
    </>,
  ],
];

export default function PrivacyPage() {
  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <h1 className="text-3xl sm:text-4xl">Privacy and care</h1>
      <p className="mt-3 text-lg text-ink-soft">
        A memorial holds things families share at the hardest time. This is how we look after them.
      </p>
      <dl className="mt-10 grid gap-8">
        {SECTIONS.map(([title, body]) => (
          <div key={title}>
            <dt className="font-serif text-xl">{title}</dt>
            <dd className="mt-2 leading-relaxed text-ink-soft">{body}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-12 text-sm text-ink-faint">
        <Link href="/" className="hover:underline">
          Back to Amara
        </Link>
      </p>
    </div>
  );
}
