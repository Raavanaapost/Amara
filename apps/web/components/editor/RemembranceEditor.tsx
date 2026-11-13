'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import { formatDate } from '@/lib/format';
import type { Calendar, Place, Remembrance, RemembranceDate, ThithiAt, WhenTwice } from '@/lib/types';
import { PlacePicker } from '../forms/PlacePicker';
import { SavedNote, useSaved } from './Saved';

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: [T, string, string][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-2">
      {options.map(([v, title, text]) => (
        <label key={v} className={`card flex cursor-pointer gap-3 p-3 ${value === v ? 'border-maroon ring-1 ring-maroon' : ''}`}>
          <input type="radio" name={name} className="mt-1 accent-maroon" checked={value === v} onChange={() => onChange(v)} />
          <span>
            <span className="block text-sm font-medium">{title}</span>
            <span className="block text-xs text-ink-soft">{text}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

function DateRow({ personId, d }: { personId: string; d: RemembranceDate }) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [familyDate, setFamilyDate] = useState(d.familyDate ?? d.date);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(date: string | null) {
    setBusy(true);
    setError(null);
    try {
      await call('POST', `/memorials/${personId}/remembrance-dates/${d.anniversary}/confirm`, { familyDate: date });
      setChanging(false);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const shown = d.familyDate ?? d.date;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="w-12 text-sm text-ink-faint">{shown.slice(0, 4)}</span>
        <span className="font-medium">
          {d.weekday}, {formatDate(shown)}
        </span>
        {d.tamilDate && <span className="text-sm text-ink-faint">{d.tamilDate}</span>}
        <span className="ml-auto text-sm">
          {d.confirmed ? (
            <span className="font-medium text-leaf">Confirmed{d.familyDate && d.familyDate !== d.date ? ' (the family’s date)' : ''}</span>
          ) : (
            <span className="flex gap-3">
              <button type="button" className="font-medium text-maroon hover:underline" disabled={busy} onClick={() => confirm(null)}>
                Confirm
              </button>
              <button type="button" className="text-ink-soft hover:underline" onClick={() => setChanging((c) => !c)}>
                Our priest gave another date
              </button>
            </span>
          )}
        </span>
      </div>
      {d.needsConfirmation && !d.confirmed && <p className="mt-1 ml-15 text-xs text-ink-soft">{d.notes.join(' ') || 'Please check this date with your priest.'}</p>}
      {changing && (
        <div className="mt-2 ml-15 flex flex-wrap items-center gap-2">
          <input type="date" className="input w-auto" value={familyDate} onChange={(e) => setFamilyDate(e.target.value)} aria-label="The date the family will observe" />
          <button type="button" className="btn-primary" disabled={busy || !familyDate} onClick={() => confirm(familyDate)}>
            Use this date
          </button>
        </div>
      )}
      {error && <p className="error-text ml-15">{error}</p>}
    </li>
  );
}

export function RemembranceEditor({ personId, remembrance }: { personId: string; remembrance: Remembrance }) {
  const router = useRouter();
  const [calendar, setCalendar] = useState<Calendar>(remembrance.rule.calendar);
  const [thithiAt, setThithiAt] = useState<ThithiAt>(remembrance.rule.thithiAt);
  const [whenTwice, setWhenTwice] = useState<WhenTwice>(remembrance.rule.whenTwice);
  const [ritesPlace, setRitesPlace] = useState<Place | null>(remembrance.rule.ritesPlace);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, markSaved] = useSaved();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call('PUT', `/memorials/${personId}/remembrance-rule`, { calendar, thithiAt, whenTwice, ritesPlaceId: ritesPlace?.id ?? null });
      markSaved();
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const d = remembrance.death;
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={save} className="grid content-start gap-5">
        {d ? (
          <div className="rounded-xl bg-parchment p-4 text-sm">
            <p className="font-medium">
              Thithi of passing: {d.thithiName.en}, {d.tamilMonthName.en} {d.tamilDay}
            </p>
            <p lang="ta" className="text-ink-soft">
              {d.tamilMonthName.ta} · {d.thithiName.ta}
            </p>
            {!d.timeKnown && <p className="mt-1 text-xs text-ink-soft">The time of passing is not known, so midday was used. Add the time in the details to be sure.</p>}
            {d.nearThithiChange && <p className="mt-1 text-xs text-ink-soft">The thithi changed close to the time of passing. Please check the thithi with your priest.</p>}
          </div>
        ) : (
          <p className="rounded-xl bg-parchment p-4 text-sm text-ink-soft">
            To work out the thithi we need {remembrance.missing.join(' and ') || 'the date and place of passing'}. Add them in the details above.
          </p>
        )}
        <Choice<Calendar>
          name="calendar"
          value={calendar}
          onChange={setCalendar}
          options={[
            ['tamil_solar', 'By the thithi (thivasam)', 'Each year on the same thithi in the Tamil month they passed away, as most families observe it.'],
            ['gregorian', 'On the English date', 'The same date on the calendar every year.'],
          ]}
        />
        {calendar === 'tamil_solar' && (
          <>
            <Choice<ThithiAt>
              name="thithiAt"
              value={thithiAt}
              onChange={setThithiAt}
              options={[
                ['aparahna', 'The thithi in the afternoon', 'The day the thithi is current in the afternoon (aparahna), the usual rule for a thivasam.'],
                ['sunrise', 'The thithi at sunrise', 'The day the thithi is current at sunrise, as some families and temples keep it.'],
              ]}
            />
            <Choice<WhenTwice>
              name="whenTwice"
              value={whenTwice}
              onChange={setWhenTwice}
              options={[
                ['second', 'When it comes twice, the second', 'Sometimes the thithi falls twice in one Tamil month. Most families keep the second.'],
                ['first', 'When it comes twice, the first', 'Keep the first one instead.'],
              ]}
            />
          </>
        )}
        <PlacePicker
          label="Where the family performs the rites"
          value={ritesPlace}
          onChange={setRitesPlace}
          hint="Sunrise and the thithi differ a little from place to place. If left empty, the place of passing is used."
        />
        {error && <p className="error-text">{error}</p>}
        <div className="flex items-center gap-3">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save and work out the dates'}
          </button>
          <SavedNote show={saved} />
        </div>
      </form>
      <div>
        <h3 className="text-lg">The coming years</h3>
        <p className="mt-1 text-sm text-ink-soft">Confirm each date once you have checked it with your priest. Reminders always use the confirmed date.</p>
        {remembrance.upcoming.length > 0 ? (
          <ul className="mt-2 divide-y divide-sandal">
            {remembrance.upcoming.map((u) => (
              <DateRow key={u.anniversary} personId={personId} d={u} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-faint">The dates appear here once the date and place of passing are known.</p>
        )}
      </div>
    </div>
  );
}
