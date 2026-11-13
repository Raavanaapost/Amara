'use client';

import { useEffect, useId, useState } from 'react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function split(value: string): { year: string; month: string; day: string } {
  const [year = '', month = '', day = ''] = value.split('-');
  return { year, month, day };
}

/** A date where the day, or the day and month, can be left out: "1938", "1938-04" or "1938-04-12". */
export function joinPartialDate(year: string, month: string, day: string): string {
  if (!/^\d{4}$/.test(year)) return '';
  if (!month) return year;
  const mm = month.padStart(2, '0');
  if (!day) return `${year}-${mm}`;
  return `${year}-${mm}-${day.padStart(2, '0')}`;
}

function daysIn(year: string, month: string): number {
  return new Date(Date.UTC(Number(year) || 2000, Number(month), 0)).getUTCDate();
}

export function PartialDateInput({
  legend,
  value,
  onChange,
  hint,
  error,
  required,
}: {
  legend: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  required?: boolean;
}) {
  const id = useId();
  // The parts are kept here while the year is still being typed; the form only sees whole dates.
  const [parts, setParts] = useState(() => split(value));
  useEffect(() => {
    setParts((current) => (joinPartialDate(current.year, current.month, current.day) === value ? current : split(value)));
  }, [value]);
  const { year, month, day } = parts;
  const badDay = Boolean(day) && (Number(day) < 1 || Number(day) > daysIn(year, month));

  const set = (next: Partial<typeof parts>) => {
    const merged = { ...parts, ...next };
    setParts(merged);
    const dayOk = !merged.day || (Number(merged.day) >= 1 && Number(merged.day) <= daysIn(merged.year, merged.month));
    onChange(dayOk ? joinPartialDate(merged.year, merged.month, merged.day) : '');
  };
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_6rem] gap-2">
        <div>
          <label htmlFor={`${id}-d`} className="sr-only">
            Day
          </label>
          <input
            id={`${id}-d`}
            className="input"
            inputMode="numeric"
            placeholder="Day"
            maxLength={2}
            value={day}
            aria-invalid={badDay || undefined}
            onChange={(e) => set({ day: e.target.value.replace(/\D/g, '') })}
            disabled={!month}
          />
        </div>
        <div>
          <label htmlFor={`${id}-m`} className="sr-only">
            Month
          </label>
          <select id={`${id}-m`} className="input" value={month ? String(Number(month)) : ''} onChange={(e) => set({ month: e.target.value, day: e.target.value ? day : '' })}>
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-y`} className="sr-only">
            Year
          </label>
          <input
            id={`${id}-y`}
            className="input"
            inputMode="numeric"
            placeholder="Year"
            maxLength={4}
            value={year}
            required={required}
            onChange={(e) => set({ year: e.target.value.replace(/\D/g, '') })}
          />
        </div>
      </div>
      {badDay && <p className="error-text">{MONTHS[Number(month) - 1]} does not have a day {day}.</p>}
      {hint && !error && !badDay && <p className="hint">{hint}</p>}
      {error && <p className="error-text">{error}</p>}
    </fieldset>
  );
}
