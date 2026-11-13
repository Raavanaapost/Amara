import type { Memorial, Place } from '@/lib/types';

/** The memorial's own fields as the forms hold them: empty strings for blanks. */
export interface Details {
  fullName: string;
  nameTamil: string;
  nickname: string;
  maidenName: string;
  gender: Memorial['gender'];
  birthDate: string;
  deathDate: string;
  deathTime: string;
  birthPlace: Place | null;
  deathPlace: Place | null;
  restingPlace: Place | null;
  restingPlaceNote: string;
  nativePlace: Place | null;
  kulaDeivam: string;
  gothram: string;
  nakshatram: string;
  bio: string;
  visibility: Memorial['visibility'];
}

export const EMPTY_DETAILS: Details = {
  fullName: '',
  nameTamil: '',
  nickname: '',
  maidenName: '',
  gender: 'unspecified',
  birthDate: '',
  deathDate: '',
  deathTime: '',
  birthPlace: null,
  deathPlace: null,
  restingPlace: null,
  restingPlaceNote: '',
  nativePlace: null,
  kulaDeivam: '',
  gothram: '',
  nakshatram: '',
  bio: '',
  visibility: 'public',
};

export function detailsOf(m: Memorial): Details {
  return {
    fullName: m.fullName,
    nameTamil: m.nameTamil ?? '',
    nickname: m.nickname ?? '',
    maidenName: m.maidenName ?? '',
    gender: m.gender,
    birthDate: m.birthDate ?? '',
    deathDate: m.deathDate,
    deathTime: m.deathTime ?? '',
    birthPlace: m.birthPlace,
    deathPlace: m.deathPlace,
    restingPlace: m.restingPlace,
    restingPlaceNote: m.restingPlaceNote ?? '',
    nativePlace: m.nativePlace,
    kulaDeivam: m.kulaDeivam ?? '',
    gothram: m.gothram ?? '',
    nakshatram: m.nakshatram ? String(m.nakshatram.index) : '',
    bio: m.bio ?? '',
    visibility: m.visibility,
  };
}

/**
 * The body for the API. A new memorial leaves blanks out; an edit sends
 * null for blanks, which clears them.
 */
export function detailsPayload(d: Details, mode: 'create' | 'update'): Record<string, unknown> {
  const blank = mode === 'create' ? undefined : null;
  const text = (v: string) => (v.trim() ? v.trim() : blank);
  return {
    fullName: d.fullName.trim(),
    nameTamil: text(d.nameTamil),
    nickname: text(d.nickname),
    maidenName: text(d.maidenName),
    gender: d.gender,
    birthDate: d.birthDate || blank,
    deathDate: d.deathDate,
    deathTime: d.deathTime || blank,
    birthPlaceId: d.birthPlace?.id ?? blank,
    deathPlaceId: d.deathPlace?.id ?? blank,
    restingPlaceId: d.restingPlace?.id ?? blank,
    restingPlaceNote: text(d.restingPlaceNote),
    nativePlaceId: d.nativePlace?.id ?? blank,
    kulaDeivam: text(d.kulaDeivam),
    gothram: text(d.gothram),
    nakshatram: d.nakshatram ? Number(d.nakshatram) : blank,
    bio: text(d.bio),
    visibility: d.visibility,
  };
}
