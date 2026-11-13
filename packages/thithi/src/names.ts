/**
 * Names in English transliteration (as Tamil families usually spell them)
 * and in Tamil script.
 */

export interface BilingualName {
  en: string;
  ta: string;
}

/** Thithi names for 1..15 of each half; 15 is Pournami, 30 is Amavasai. */
const THITHI_BASE: BilingualName[] = [
  { en: 'Prathamai', ta: 'பிரதமை' },
  { en: 'Dwithiyai', ta: 'துவிதியை' },
  { en: 'Thrithiyai', ta: 'திருதியை' },
  { en: 'Chathurthi', ta: 'சதுர்த்தி' },
  { en: 'Panchami', ta: 'பஞ்சமி' },
  { en: 'Shashti', ta: 'சஷ்டி' },
  { en: 'Sapthami', ta: 'சப்தமி' },
  { en: 'Ashtami', ta: 'அஷ்டமி' },
  { en: 'Navami', ta: 'நவமி' },
  { en: 'Dasami', ta: 'தசமி' },
  { en: 'Ekadasi', ta: 'ஏகாதசி' },
  { en: 'Dwadasi', ta: 'துவாதசி' },
  { en: 'Thirayodasi', ta: 'திரயோதசி' },
  { en: 'Chathurdasi', ta: 'சதுர்த்தசி' },
];

const POURNAMI: BilingualName = { en: 'Pournami', ta: 'பௌர்ணமி' };
const AMAVASAI: BilingualName = { en: 'Amavasai', ta: 'அமாவாசை' };

export type Paksha = 'shukla' | 'krishna';

export const PAKSHA_NAMES: Record<Paksha, BilingualName & { sanskrit: string }> = {
  shukla: { en: 'Valarpirai', ta: 'வளர்பிறை', sanskrit: 'Shukla Paksha' },
  krishna: { en: 'Theipirai', ta: 'தேய்பிறை', sanskrit: 'Krishna Paksha' },
};

export function thithiName(thithi: number): BilingualName {
  assertThithi(thithi);
  if (thithi === 15) return POURNAMI;
  if (thithi === 30) return AMAVASAI;
  return THITHI_BASE[(thithi - 1) % 15]!;
}

export function pakshaOf(thithi: number): Paksha {
  assertThithi(thithi);
  return thithi <= 15 ? 'shukla' : 'krishna';
}

/** e.g. "Theipirai Dasami" (waning-half tenth day). Pournami and Amavasai stand alone. */
export function thithiLabel(thithi: number): BilingualName {
  const name = thithiName(thithi);
  if (thithi === 15 || thithi === 30) return name;
  const paksha = PAKSHA_NAMES[pakshaOf(thithi)];
  return { en: `${paksha.en} ${name.en}`, ta: `${paksha.ta} ${name.ta}` };
}

function assertThithi(thithi: number): void {
  if (!Number.isInteger(thithi) || thithi < 1 || thithi > 30) {
    throw new RangeError(`Thithi must be an integer from 1 to 30, got ${thithi}`);
  }
}

/** Tamil solar months, index 0 = Chithirai (Sun in Mesham). */
export const TAMIL_MONTHS: (BilingualName & { rasi: string })[] = [
  { en: 'Chithirai', ta: 'சித்திரை', rasi: 'Mesham' },
  { en: 'Vaikasi', ta: 'வைகாசி', rasi: 'Rishabam' },
  { en: 'Aani', ta: 'ஆனி', rasi: 'Mithunam' },
  { en: 'Aadi', ta: 'ஆடி', rasi: 'Kadagam' },
  { en: 'Aavani', ta: 'ஆவணி', rasi: 'Simmam' },
  { en: 'Purattasi', ta: 'புரட்டாசி', rasi: 'Kanni' },
  { en: 'Aippasi', ta: 'ஐப்பசி', rasi: 'Thulam' },
  { en: 'Karthigai', ta: 'கார்த்திகை', rasi: 'Viruchigam' },
  { en: 'Margazhi', ta: 'மார்கழி', rasi: 'Dhanusu' },
  { en: 'Thai', ta: 'தை', rasi: 'Magaram' },
  { en: 'Maasi', ta: 'மாசி', rasi: 'Kumbam' },
  { en: 'Panguni', ta: 'பங்குனி', rasi: 'Meenam' },
];

export function tamilMonthName(index: number): BilingualName {
  const m = TAMIL_MONTHS[index];
  if (!m) throw new RangeError(`Tamil month index must be 0..11, got ${index}`);
  return { en: m.en, ta: m.ta };
}

/** The 27 nakshatrams (birth stars), index 1 = Ashwini. */
export const NAKSHATRAMS: BilingualName[] = [
  { en: 'Ashwini', ta: 'அஸ்வினி' },
  { en: 'Bharani', ta: 'பரணி' },
  { en: 'Karthigai', ta: 'கார்த்திகை' },
  { en: 'Rohini', ta: 'ரோகிணி' },
  { en: 'Mirugaseerisham', ta: 'மிருகசீரிஷம்' },
  { en: 'Thiruvathirai', ta: 'திருவாதிரை' },
  { en: 'Punarpoosam', ta: 'புனர்பூசம்' },
  { en: 'Poosam', ta: 'பூசம்' },
  { en: 'Ayilyam', ta: 'ஆயில்யம்' },
  { en: 'Magam', ta: 'மகம்' },
  { en: 'Pooram', ta: 'பூரம்' },
  { en: 'Uthiram', ta: 'உத்திரம்' },
  { en: 'Hastham', ta: 'அஸ்தம்' },
  { en: 'Chithirai', ta: 'சித்திரை' },
  { en: 'Swathi', ta: 'சுவாதி' },
  { en: 'Visakam', ta: 'விசாகம்' },
  { en: 'Anusham', ta: 'அனுஷம்' },
  { en: 'Kettai', ta: 'கேட்டை' },
  { en: 'Moolam', ta: 'மூலம்' },
  { en: 'Pooradam', ta: 'பூராடம்' },
  { en: 'Uthiradam', ta: 'உத்திராடம்' },
  { en: 'Thiruvonam', ta: 'திருவோணம்' },
  { en: 'Avittam', ta: 'அவிட்டம்' },
  { en: 'Sathayam', ta: 'சதயம்' },
  { en: 'Poorattathi', ta: 'பூரட்டாதி' },
  { en: 'Uthirattathi', ta: 'உத்திரட்டாதி' },
  { en: 'Revathi', ta: 'ரேவதி' },
];

export function nakshatramName(index: number): BilingualName {
  const n = NAKSHATRAMS[index - 1];
  if (!n) throw new RangeError(`Nakshatram index must be 1..27, got ${index}`);
  return n;
}
