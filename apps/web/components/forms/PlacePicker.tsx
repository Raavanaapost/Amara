'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { call, errorMessage } from '@/lib/client';
import type { Place } from '@/lib/types';
import { AddPlace } from './AddPlace';

interface Props {
  label: React.ReactNode;
  value: Place | null;
  onChange: (place: Place | null) => void;
  hint?: string;
  error?: string;
  placeholder?: string;
  /** Lets a signed-in person add a village the gazetteer does not know. */
  allowAdd?: boolean;
  required?: boolean;
}

/** Type a town or village and pick it from the list, e.g. "Valvettithurai" or "Madras". */
export function PlacePicker({ label, value, onChange, hint, error, placeholder = 'Town or village', allowAdd = false, required }: Props) {
  const id = useId();
  const [query, setQuery] = useState(value?.label ?? '');
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => setQuery(value?.label ?? ''), [value]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2 || q === value?.label) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { places } = await call<{ places: Place[] }>('GET', `/places?q=${encodeURIComponent(q)}`);
        if (!controller.signal.aborted) {
          setResults(places);
          setActive(places.length > 0 ? 0 : -1);
          setFailed(null);
        }
      } catch (e) {
        if (!controller.signal.aborted) setFailed(errorMessage(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open, value]);

  useEffect(() => {
    function close(e: MouseEvent) {
      if (wrapper.current && !wrapper.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  function choose(place: Place) {
    onChange(place);
    setQuery(place.label);
    setOpen(false);
    setResults([]);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const listId = `${id}-list`;
  const showList = open && query.trim().length >= 2 && query !== value?.label;

  return (
    <div ref={wrapper} className="relative">
      <label htmlFor={`${id}-input`} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={`${id}-input`}
          className="input pr-9"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          value={query}
          placeholder={placeholder}
          required={required && !value}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (value) onChange(null);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {value && (
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-ink-faint hover:bg-parchment hover:text-ink"
            aria-label="Clear the place"
            onClick={() => {
              onChange(null);
              setQuery('');
            }}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="error-text">{error}</p>}
      {showList && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-sandal bg-white shadow-lg">
          <ul id={listId} role="listbox" aria-label="Places" className="max-h-72 overflow-y-auto py-1">
            {results.map((p, i) => (
              <li
                key={p.id}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-parchment' : ''}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(p);
                }}
              >
                <span className="font-medium">{p.name}</span>
                <span className="text-ink-faint">{[p.region, p.countryName].filter(Boolean).join(', ') ? `, ${[p.region, p.countryName].filter(Boolean).join(', ')}` : ''}</span>
              </li>
            ))}
            {!loading && results.length === 0 && <li className="px-3 py-2 text-sm text-ink-faint">{failed ?? 'No place found with that name.'}</li>}
            {loading && results.length === 0 && <li className="px-3 py-2 text-sm text-ink-faint">Looking…</li>}
          </ul>
          {allowAdd && (
            <button
              type="button"
              className="w-full border-t border-sandal px-3 py-2 text-left text-sm font-medium text-maroon hover:bg-parchment"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                setAdding(true);
              }}
            >
              Can’t find it? Add “{query.trim()}” to the map
            </button>
          )}
        </div>
      )}
      {adding && (
        <AddPlace
          initialName={query.trim()}
          onCancel={() => setAdding(false)}
          onAdded={(place) => {
            setAdding(false);
            choose(place);
          }}
        />
      )}
    </div>
  );
}
