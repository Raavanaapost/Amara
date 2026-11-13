'use client';

export const CAUSES: [string, string][] = [
  ['natural_old_age', 'Natural causes in old age'],
  ['heart_disease', 'Heart disease'],
  ['stroke', 'Stroke'],
  ['cancer', 'Cancer'],
  ['infection', 'Infection or illness'],
  ['respiratory', 'Lung or breathing illness'],
  ['kidney_liver', 'Kidney or liver illness'],
  ['diabetes', 'Diabetes'],
  ['road_accident', 'Road accident'],
  ['other_accident', 'Other accident'],
  ['conflict', 'War or conflict'],
  ['other', 'Other'],
  ['prefer_not_to_say', 'Prefer not to say'],
];

export interface Cause {
  category: string;
  detail: string;
  visibility: 'private' | 'public';
  consent: boolean;
}

export const EMPTY_CAUSE: Cause = { category: '', detail: '', visibility: 'private', consent: false };

export function causePayload(c: Cause) {
  return { category: c.category, detail: c.detail.trim() || undefined, visibility: c.visibility, consent: c.consent };
}

/** Cause of death is never asked for. It is private unless the family chooses otherwise. */
export function CauseFields({ value, onChange, errors = {} }: { value: Cause; onChange: (c: Cause) => void; errors?: Record<string, string> }) {
  const set = <K extends keyof Cause>(k: K, v: Cause[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="grid gap-4">
      <label>
        <span className="label">Cause of death</span>
        <select className="input" value={value.category} onChange={(e) => set('category', e.target.value)}>
          <option value="">Choose…</option>
          {CAUSES.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        {errors['causeOfDeath.category'] && <span className="error-text">{errors['causeOfDeath.category']}</span>}
      </label>
      <label>
        <span className="label">
          A few words <span className="font-normal text-ink-faint">(optional)</span>
        </span>
        <input className="input" value={value.detail} onChange={(e) => set('detail', e.target.value)} maxLength={2000} />
      </label>
      <div>
        <p className="label">Who can see it</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ['private', 'Only the people who manage this memorial'],
              ['public', 'Everyone who visits the memorial'],
            ] as const
          ).map(([v, text]) => (
            <label key={v} className="flex items-center gap-2 text-sm">
              <input type="radio" className="accent-maroon" checked={value.visibility === v} onChange={() => set('visibility', v)} />
              {text}
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 accent-maroon" checked={value.consent} onChange={(e) => set('consent', e.target.checked)} />
        <span>The close family agree to this being recorded.</span>
      </label>
      {errors['causeOfDeath.consent'] && <span className="error-text">{errors['causeOfDeath.consent']}</span>}
      {errors.consent && <span className="error-text">{errors.consent}</span>}
    </div>
  );
}
