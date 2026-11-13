const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

/** English name of a country from its ISO code: "LK" → "Sri Lanka". */
export function countryName(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}
