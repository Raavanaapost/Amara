'use client';

import { NAKSHATRAMS } from '@amara/thithi/names';
import { PartialDateInput } from '../forms/PartialDateInput';
import { PlacePicker } from '../forms/PlacePicker';
import type { Details } from './details';

type Errors = Record<string, string>;

function Optional() {
  return <span className="font-normal text-ink-faint"> (optional)</span>;
}

export function DetailsFields({ value, onChange, errors }: { value: Details; onChange: (d: Details) => void; errors: Errors }) {
  const set = <K extends keyof Details>(key: K, v: Details[K]) => onChange({ ...value, [key]: v });
  const firstName = value.nickname || value.fullName.trim().split(/\s+/).pop() || 'them';

  return (
    <div className="grid gap-8">
      <fieldset className="grid gap-4">
        <legend className="mb-1 font-serif text-xl">Their name</legend>
        <label>
          <span className="label">Full name</span>
          <input className="input" value={value.fullName} onChange={(e) => set('fullName', e.target.value)} required minLength={2} maxLength={160} placeholder="e.g. Kanagaratnam Sivapalan" />
          {errors.fullName && <span className="error-text">{errors.fullName}</span>}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">
              Name in Tamil
              <Optional />
            </span>
            <input className="input" lang="ta" value={value.nameTamil} onChange={(e) => set('nameTamil', e.target.value)} maxLength={160} placeholder="கனகரத்தினம் சிவபாலன்" />
          </label>
          <label>
            <span className="label">
              Known to family as
              <Optional />
            </span>
            <input className="input" value={value.nickname} onChange={(e) => set('nickname', e.target.value)} maxLength={80} placeholder="Appa, Periyamma, Raja…" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">They were</span>
            <select className="input" value={value.gender} onChange={(e) => set('gender', e.target.value as Details['gender'])}>
              <option value="unspecified">Prefer not to say</option>
              <option value="female">A woman</option>
              <option value="male">A man</option>
              <option value="other">Another gender</option>
            </select>
          </label>
          {value.gender === 'female' && (
            <label>
              <span className="label">
                Name before marriage
                <Optional />
              </span>
              <input className="input" value={value.maidenName} onChange={(e) => set('maidenName', e.target.value)} maxLength={120} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 font-serif text-xl">Their passing</legend>
        <p className="-mt-2 text-sm text-ink-soft">
          The date, time and place of passing let us work out the thithi, so the family is reminded before the thivasam every year.
        </p>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <PartialDateInput legend="Date of passing" value={value.deathDate} onChange={(v) => set('deathDate', v)} error={errors.deathDate} required />
          <label>
            <span className="label">
              Time
              <Optional />
            </span>
            <input className="input" type="time" value={value.deathTime} onChange={(e) => set('deathTime', e.target.value)} />
            {errors.deathTime ? <span className="error-text">{errors.deathTime}</span> : <span className="hint">Local time, if known.</span>}
          </label>
        </div>
        <PlacePicker
          label="Place of passing"
          value={value.deathPlace}
          onChange={(p) => set('deathPlace', p)}
          allowAdd
          error={errors.deathPlaceId}
          hint="The town or city. Start typing and choose from the list."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <PlacePicker
            label={
              <>
                Resting place
                <Optional />
              </>
            }
            value={value.restingPlace}
            onChange={(p) => set('restingPlace', p)}
            allowAdd
            hint="Where they were buried, cremated or their ashes taken."
          />
          <label>
            <span className="label">
              About the resting place
              <Optional />
            </span>
            <input className="input" value={value.restingPlaceNote} onChange={(e) => set('restingPlaceNote', e.target.value)} maxLength={300} placeholder="e.g. Ashes taken to the sea at Keerimalai" />
          </label>
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 font-serif text-xl">Their birth and roots</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <PartialDateInput
            legend={
              <>
                Date of birth
                <Optional />
              </>
            }
            value={value.birthDate}
            onChange={(v) => set('birthDate', v)}
            error={errors.birthDate}
            hint="Just the year is fine."
          />
          <PlacePicker
            label={
              <>
                Place of birth
                <Optional />
              </>
            }
            value={value.birthPlace}
            onChange={(p) => set('birthPlace', p)}
            allowAdd
          />
        </div>
        <PlacePicker
          label={
            <>
              Native place (ஊர்)
              <Optional />
            </>
          }
          value={value.nativePlace}
          onChange={(p) => set('nativePlace', p)}
          allowAdd
          hint={`The family's home village, if it is not where ${firstName} was born.`}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <label>
            <span className="label">
              Kula deivam
              <Optional />
            </span>
            <input className="input" value={value.kulaDeivam} onChange={(e) => set('kulaDeivam', e.target.value)} maxLength={120} placeholder="e.g. Murugan" />
          </label>
          <label>
            <span className="label">
              Gothram
              <Optional />
            </span>
            <input className="input" value={value.gothram} onChange={(e) => set('gothram', e.target.value)} maxLength={80} />
          </label>
          <label>
            <span className="label">
              Birth star
              <Optional />
            </span>
            <select className="input" value={value.nakshatram} onChange={(e) => set('nakshatram', e.target.value)}>
              <option value="">Not known</option>
              {NAKSHATRAMS.map((n, i) => (
                <option key={n.en} value={i + 1}>
                  {n.en} · {n.ta}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-1 font-serif text-xl">Their story</legend>
        <label>
          <span className="label">
            Life story
            <Optional />
          </span>
          <textarea
            className="input min-h-48 leading-relaxed"
            value={value.bio}
            onChange={(e) => set('bio', e.target.value)}
            maxLength={20000}
            placeholder={`Who ${firstName} was, the work they did, the people they loved, what the family remembers most. Leave a blank line between paragraphs.`}
          />
          {errors.bio && <span className="error-text">{errors.bio}</span>}
        </label>
        <div>
          <p className="label">Who can find this memorial</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['public', 'Everyone', 'Shown on the map and in search.'],
                ['unlisted', 'Only people with the link', 'Not on the map, in search or in search engines.'],
              ] as const
            ).map(([v, title, text]) => (
              <label key={v} className={`card flex cursor-pointer gap-3 p-3 ${value.visibility === v ? 'border-maroon ring-1 ring-maroon' : ''}`}>
                <input type="radio" name="visibility" className="mt-1 accent-maroon" checked={value.visibility === v} onChange={() => set('visibility', v)} />
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block text-xs text-ink-soft">{text}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>
    </div>
  );
}
