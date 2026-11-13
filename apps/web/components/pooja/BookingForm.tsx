'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import { formatDate, money } from '@/lib/format';
import type { Memorial, MemorialCard, PoojaPackage, Temple } from '@/lib/types';

interface Props {
  packages: PoojaPackage[];
  temples: Temple[];
  memorials: MemorialCard[];
  initial: { memorial: string | null; package: string | null; date: string | null };
  user: { displayName: string; email: string };
}

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function BookingForm({ packages, temples, memorials, initial, user }: Props) {
  const [slug, setSlug] = useState(initial.memorial ?? memorials[0]?.slug ?? '');
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [code, setCode] = useState(packages.some((p) => p.code === initial.package) ? initial.package! : (packages[0]?.code ?? ''));
  const [date, setDate] = useState(initial.date && initial.date >= tomorrow() ? initial.date : '');
  const [templeChoice, setTempleChoice] = useState<'listed' | 'family_temple' | 'any'>('listed');
  const [templeId, setTempleId] = useState('');
  const [familyTempleName, setFamilyTempleName] = useState('');
  const [familyTempleTown, setFamilyTempleTown] = useState('');
  const [deceasedName, setDeceasedName] = useState('');
  const [gothram, setGothram] = useState('');
  const [nakshatram, setNakshatram] = useState('');
  const [performedBy, setPerformedBy] = useState(user.displayName);
  const [familyMembers, setFamilyMembers] = useState('');
  const [notes, setNotes] = useState('');
  const [contactName, setContactName] = useState(user.displayName);
  const [contactEmail, setContactEmail] = useState(user.email);
  const [contactPhone, setContactPhone] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const pkg = packages.find((p) => p.code === code);
  const currencies = pkg ? Object.keys(pkg.prices) : [];
  const price = pkg?.prices[currency];

  // The sankalpam starts from what the memorial already knows.
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    call<Memorial>('GET', `/memorials/${encodeURIComponent(slug)}`)
      .then((m) => {
        if (cancelled) return;
        setMemorial(m);
        setDeceasedName(m.fullName);
        setGothram(m.gothram ?? '');
        setNakshatram(m.nakshatram?.en ?? '');
      })
      .catch(() => setMemorial(null));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (pkg && !(currency in pkg.prices)) setCurrency(Object.keys(pkg.prices)[0] ?? 'USD');
  }, [pkg, currency]);

  const nextThivasam = memorial?.remembrance.upcoming.find((u) => u.date >= tomorrow());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!memorial) return;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const { checkoutUrl } = await call<{ reference: string; checkoutUrl: string }>('POST', '/poojas/bookings', {
        personId: memorial.id,
        packageCode: code,
        templeChoice,
        templeId: templeChoice === 'listed' ? templeId || undefined : undefined,
        familyTempleName: templeChoice === 'family_temple' ? familyTempleName.trim() || undefined : undefined,
        familyTempleTown: templeChoice === 'family_temple' ? familyTempleTown.trim() || undefined : undefined,
        requestedDate: date,
        currency,
        sankalpam: {
          deceasedName: deceasedName.trim(),
          gothram: gothram.trim() || undefined,
          nakshatram: nakshatram.trim() || undefined,
          performedBy: performedBy.trim() || undefined,
          familyMembers: familyMembers
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          notes: notes.trim() || undefined,
        },
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim() || undefined,
      });
      window.location.href = checkoutUrl;
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setBusy(false);
    }
  }

  const countries = [...new Set(temples.map((t) => t.town?.split(', ').pop() ?? 'Other'))];

  return (
    <form onSubmit={submit} className="grid gap-8">
      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">1. In whose name</legend>
        {memorials.length > 0 ? (
          <select className="input" value={slug} onChange={(e) => setSlug(e.target.value)} required>
            {memorials.map((m) => (
              <option key={m.id} value={m.slug}>
                {m.fullName} ({m.birthYear ? `${m.birthYear}–` : ''}
                {m.deathYear})
              </option>
            ))}
          </select>
        ) : (
          <p className="text-sm text-ink-soft">
            A pooja is booked from a memorial. <Link href="/search" className="text-maroon underline">Find them</Link> or{' '}
            <Link href="/memorials/new" className="text-maroon underline">create a memorial</Link> first.
          </p>
        )}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">2. Which pooja</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {packages.map((p) => (
            <label key={p.code} className={`card flex cursor-pointer gap-3 p-3 ${code === p.code ? 'border-maroon ring-1 ring-maroon' : ''}`}>
              <input type="radio" name="package" className="mt-1 accent-maroon" checked={code === p.code} onChange={() => setCode(p.code)} />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-sm text-maroon">{p.prices[currency] !== undefined ? money(p.prices[currency]!, currency) : ''}</span>
                </span>
                <span className="block text-xs text-ink-soft">{p.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">3. When</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label>
            <span className="label">Date</span>
            <input className="input w-auto" type="date" value={date} min={tomorrow()} onChange={(e) => setDate(e.target.value)} required />
          </label>
          {nextThivasam && nextThivasam.date !== date && (
            <button type="button" className="btn-quiet" onClick={() => setDate(nextThivasam.date)}>
              Use the next thivasam: {formatDate(nextThivasam.date)}
            </button>
          )}
        </div>
        {fields.requestedDate && <p className="error-text">{fields.requestedDate}</p>}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">4. Where</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              ['listed', 'A temple from our list'],
              ['family_temple', 'Our family temple'],
              ['any', 'Any good temple'],
            ] as const
          ).map(([v, l]) => (
            <label key={v} className={`card flex cursor-pointer items-center gap-2 p-3 text-sm ${templeChoice === v ? 'border-maroon ring-1 ring-maroon' : ''}`}>
              <input type="radio" name="templeChoice" className="accent-maroon" checked={templeChoice === v} onChange={() => setTempleChoice(v)} />
              {l}
            </label>
          ))}
        </div>
        {templeChoice === 'listed' && (
          <select className="input" value={templeId} onChange={(e) => setTempleId(e.target.value)} required>
            <option value="">Choose a temple…</option>
            {countries.map((c) => (
              <optgroup key={c} label={c}>
                {temples
                  .filter((t) => (t.town?.split(', ').pop() ?? 'Other') === c)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.town ? `, ${t.town.split(', ')[0]}` : ''}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        )}
        {templeChoice === 'family_temple' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Temple name, e.g. Pillaiyar Kovil" value={familyTempleName} onChange={(e) => setFamilyTempleName(e.target.value)} required maxLength={160} aria-label="Temple name" />
            <input className="input" placeholder="Village or town" value={familyTempleTown} onChange={(e) => setFamilyTempleTown(e.target.value)} maxLength={160} aria-label="Village or town" />
          </div>
        )}
        {templeChoice === 'any' && <p className="text-sm text-ink-soft">We will choose a temple near their native place and tell you which before the day.</p>}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">5. The sankalpam</legend>
        <p className="-mt-2 text-sm text-ink-soft">The priest says these names in the pooja. Please check the spelling.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="sm:col-span-3">
            <span className="label">Their name</span>
            <input className="input" value={deceasedName} onChange={(e) => setDeceasedName(e.target.value)} required minLength={2} maxLength={160} />
          </label>
          <label>
            <span className="label">Gothram</span>
            <input className="input" value={gothram} onChange={(e) => setGothram(e.target.value)} maxLength={80} />
          </label>
          <label>
            <span className="label">Nakshatram</span>
            <input className="input" value={nakshatram} onChange={(e) => setNakshatram(e.target.value)} maxLength={40} />
          </label>
          <label>
            <span className="label">Performed by</span>
            <input className="input" value={performedBy} onChange={(e) => setPerformedBy(e.target.value)} maxLength={160} />
          </label>
        </div>
        <label>
          <span className="label">
            Family members to include <span className="font-normal text-ink-faint">(one per line)</span>
          </span>
          <textarea className="input min-h-20" value={familyMembers} onChange={(e) => setFamilyMembers(e.target.value)} />
        </label>
        <label>
          <span className="label">
            Anything the priest should know <span className="font-normal text-ink-faint">(optional)</span>
          </span>
          <textarea className="input min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
        </label>
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-1 font-serif text-xl">6. How we reach you</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            <span className="label">Name</span>
            <input className="input" value={contactName} onChange={(e) => setContactName(e.target.value)} required minLength={2} maxLength={120} />
          </label>
          <label>
            <span className="label">Email</span>
            <input className="input" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
            {fields.contactEmail && <span className="error-text">{fields.contactEmail}</span>}
          </label>
          <label>
            <span className="label">
              Phone or WhatsApp <span className="font-normal text-ink-faint">(optional)</span>
            </span>
            <input className="input" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} maxLength={40} />
          </label>
        </div>
      </fieldset>

      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <label className="flex items-center gap-2 text-sm">
          Pay in
          <select className="input w-auto py-1.5" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-4">
          <span className="font-serif text-2xl text-maroon">{price !== undefined ? money(price, currency) : ''}</span>
          <button type="submit" className="btn-primary" disabled={busy || !memorial || !pkg}>
            {busy ? 'One moment…' : 'Continue to payment'}
          </button>
        </div>
        {error && (
          <p className="error-text w-full" role="alert">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
