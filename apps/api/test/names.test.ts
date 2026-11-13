import { describe, expect, it } from 'vitest';
import { normalizeText, phoneticKey, searchFields, slugify } from '../src/common/names.js';

describe('normalizeText', () => {
  it('lower-cases, drops accents and punctuation, and squeezes spaces', () => {
    expect(normalizeText('  Kanagaratnam   SIVAPALAN, B.Sc. ')).toBe('kanagaratnam sivapalan b sc');
    expect(normalizeText('Señora Ramírez')).toBe('senora ramirez');
  });

  it('keeps Tamil letters', () => {
    expect(normalizeText('சிவபாலன்')).toMatch(/[஀-௿]/);
  });
});

describe('phoneticKey', () => {
  it.each([
    ['Selvarajah', 'Chelvarasa'],
    ['Shivalingam', 'Sivalingam'],
    ['Murugan', 'Murukan'],
    ['Thangamma', 'Tangamma'],
    ['Ponnammah', 'Ponnamma'],
    ['Jeyakumar', 'Seyakumar'],
  ])('treats %s and %s as the same name', (a, b) => {
    expect(phoneticKey(a)).toBe(phoneticKey(b));
  });

  it('keeps different names apart', () => {
    expect(phoneticKey('Kandasamy')).not.toBe(phoneticKey('Ramasamy'));
  });
});

describe('searchFields', () => {
  it('joins the names that are present', () => {
    expect(searchFields(['Saraswathy Krishnan', null, ' ', 'Amma'])).toEqual({
      searchText: 'saraswathy krishnan amma',
      searchKey: phoneticKey('Saraswathy Krishnan Amma'),
    });
  });
});

describe('slugify', () => {
  it('makes a readable address', () => {
    expect(slugify('Kanagaratnam Sivapalan 2021')).toBe('kanagaratnam-sivapalan-2021');
    expect(slugify('Éllen  O’Brien')).toBe('ellen-o-brien');
  });

  it('falls back when nothing is left', () => {
    expect(slugify('சிவபாலன்')).toBe('memorial');
  });
});
