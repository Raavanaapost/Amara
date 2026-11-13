'use client';

import { useState } from 'react';
import { ApiError, call, errorMessage } from '@/lib/client';
import { formatDate } from '@/lib/format';
import type { ArchivePlan, MemorialCard } from '@/lib/types';

const CURRENCIES = ['USD', 'GBP', 'CAD', 'INR'] as const;

export function ArchivePurchase({ plans, memorials, preselected }: { plans: ArchivePlan[]; memorials: MemorialCard[]; preselected: string | null }) {
  const open = memorials.filter((m) => !m.archivedUntil);
  const [tier, setTier] = useState<ArchivePlan['tier']>('heritage');
  const [chosen, setChosen] = useState<string[]>(() => {
    const first = open.find((m) => m.slug === preselected) ?? open[0];
    return first ? [first.id] : [];
  });
  const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>('USD');
  const [successorName, setSuccessorName] = useState('');
  const [successorEmail, setSuccessorEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const plan = plans.find((p) => p.tier === tier)!;
  const price = plan.prices.find((p) => p.currency === currency);
  const tooMany = chosen.length > plan.people;

  function toggle(id: string) {
    setChosen((c) => {
      if (c.includes(id)) return c.filter((x) => x !== id);
      return plan.people === 1 ? [id] : [...c, id];
    });
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (chosen.length === 0 || tooMany) return;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const [personId, ...others] = chosen;
      const { checkoutUrl } = await call<{ checkoutUrl: string }>('POST', '/archive/purchase', {
        personId,
        otherPersonIds: others.length ? others : undefined,
        tier,
        currency,
        successorName: successorName.trim() || undefined,
        successorEmail: successorEmail.trim() || undefined,
      });
      window.location.href = checkoutUrl;
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={pay} className="card grid gap-6 p-6">
      <div>
        <p className="label">Plan</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {plans.map((p) => (
            <label key={p.tier} className={`card flex cursor-pointer gap-3 p-3 ${tier === p.tier ? 'border-maroon ring-1 ring-maroon' : ''}`}>
              <input
                type="radio"
                name="tier"
                className="mt-1 accent-maroon"
                checked={tier === p.tier}
                onChange={() => {
                  setTier(p.tier);
                  if (p.people === 1) setChosen((c) => c.slice(0, 1));
                }}
              />
              <span>
                <span className="block font-medium">{p.name}</span>
                <span className="block text-xs text-ink-soft">{p.people === 1 ? 'One memorial' : `Up to ${p.people} memorials in one family`}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <fieldset>
        <legend className="label">{plan.people === 1 ? 'Which memorial' : `Which memorials (up to ${plan.people})`}</legend>
        <ul className={`grid gap-2 ${memorials.length > 6 ? 'max-h-96 overflow-y-auto pr-1' : ''}`}>
          {memorials.map((m) => {
            const archived = Boolean(m.archivedUntil);
            return (
              <li key={m.id}>
                <label className={`flex items-center gap-3 rounded-xl border border-sandal bg-white px-3 py-2 ${archived ? 'opacity-60' : 'cursor-pointer'}`}>
                  <input
                    type={plan.people === 1 ? 'radio' : 'checkbox'}
                    name="memorial"
                    className="accent-maroon"
                    disabled={archived}
                    checked={chosen.includes(m.id)}
                    onChange={() => toggle(m.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.fullName}</span>
                    <span className="block text-xs text-ink-faint">{archived ? `Already archived until ${formatDate(m.archivedUntil)}` : `${m.birthYear ? `${m.birthYear} – ` : ''}${m.deathYear}`}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {tooMany && <p className="error-text">The {plan.name} covers up to {plan.people} memorials.</p>}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="label">The next keeper</legend>
        <p className="-mt-1 text-sm text-ink-soft">Who should look after the memorial when you no longer can? We contact them only if it needs a new keeper.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="sr-only">Their name</span>
            <input className="input" placeholder="Their name" value={successorName} onChange={(e) => setSuccessorName(e.target.value)} maxLength={120} />
          </label>
          <label>
            <span className="sr-only">Their email</span>
            <input className="input" type="email" placeholder="Their email" value={successorEmail} onChange={(e) => setSuccessorEmail(e.target.value)} maxLength={254} />
            {fields.successorEmail && <span className="error-text">{fields.successorEmail}</span>}
          </label>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-sandal pt-5">
        <label>
          <span className="label">Pay in</span>
          <select className="input w-auto" value={currency} onChange={(e) => setCurrency(e.target.value as typeof currency)}>
            {CURRENCIES.filter((c) => plan.prices.some((p) => p.currency === c)).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="text-right">
          <p className="text-sm text-ink-faint">One payment, no renewals</p>
          <p className="font-serif text-3xl text-maroon">{price?.amount}</p>
        </div>
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={busy || chosen.length === 0 || tooMany}>
        {busy ? 'One moment…' : `Archive for 100 years · ${price?.amount ?? ''}`}
      </button>
    </form>
  );
}
