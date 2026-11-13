/**
 * Place data the GeoNames city list does not cover well.
 *
 * The list only has places with 1,000+ people and a recorded population, so
 * many Jaffna-area towns and villages are missing. Coordinates here are
 * approximate, which is enough for the map and for sunrise times.
 */

export interface ExtraPlace {
  name: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  region?: string;
  /** Other spellings and the Tamil name, for search. */
  alt?: string[];
}

const NORTH = 'Northern Province';
const EAST = 'Eastern Province';

export const EXTRA_PLACES: ExtraPlace[] = [
  // Jaffna peninsula and islands
  { name: 'Valvettithurai', countryCode: 'LK', latitude: 9.8167, longitude: 80.1667, region: NORTH, alt: ['VVT', 'வல்வெட்டித்துறை'] },
  { name: 'Chavakachcheri', countryCode: 'LK', latitude: 9.6585, longitude: 80.1628, region: NORTH, alt: ['Chavakacheri', 'சாவகச்சேரி'] },
  { name: 'Nallur', countryCode: 'LK', latitude: 9.672, longitude: 80.03, region: NORTH, alt: ['நல்லூர்'] },
  { name: 'Kopay', countryCode: 'LK', latitude: 9.7, longitude: 80.064, region: NORTH, alt: ['Koppay', 'கோப்பாய்'] },
  { name: 'Tellippalai', countryCode: 'LK', latitude: 9.7856, longitude: 80.0378, region: NORTH, alt: ['Tellipalai', 'தெல்லிப்பழை'] },
  { name: 'Manipay', countryCode: 'LK', latitude: 9.7239, longitude: 80.0006, region: NORTH, alt: ['மானிப்பாய்'] },
  { name: 'Chunnakam', countryCode: 'LK', latitude: 9.7472, longitude: 80.0278, region: NORTH, alt: ['சுன்னாகம்'] },
  { name: 'Kokuvil', countryCode: 'LK', latitude: 9.6997, longitude: 80.0167, region: NORTH, alt: ['Kokkuvil', 'கொக்குவில்'] },
  { name: 'Udupiddy', countryCode: 'LK', latitude: 9.8, longitude: 80.1833, region: NORTH, alt: ['Udupitty', 'உடுப்பிட்டி'] },
  { name: 'Nelliady', countryCode: 'LK', latitude: 9.8017, longitude: 80.1667, region: NORTH, alt: ['Nelliyadi', 'நெல்லியடி'] },
  { name: 'Karaveddy', countryCode: 'LK', latitude: 9.78, longitude: 80.19, region: NORTH, alt: ['Karavetti', 'கரவெட்டி'] },
  { name: 'Atchuvely', countryCode: 'LK', latitude: 9.7667, longitude: 80.1, region: NORTH, alt: ['Achchuveli', 'அச்சுவேலி'] },
  { name: 'Kankesanthurai', countryCode: 'LK', latitude: 9.8167, longitude: 80.0333, region: NORTH, alt: ['KKS', 'காங்கேசன்துறை'] },
  { name: 'Keerimalai', countryCode: 'LK', latitude: 9.8178, longitude: 80.0094, region: NORTH, alt: ['கீரிமலை'] },
  { name: 'Kodikamam', countryCode: 'LK', latitude: 9.6833, longitude: 80.2167, region: NORTH, alt: ['கொடிகாமம்'] },
  { name: 'Karainagar', countryCode: 'LK', latitude: 9.7461, longitude: 79.8853, region: NORTH, alt: ['காரைநகர்'] },
  { name: 'Kayts', countryCode: 'LK', latitude: 9.695, longitude: 79.86, region: NORTH, alt: ['Oorkavatturai', 'Urkavalturai', 'ஊர்காவற்துறை'] },
  { name: 'Velanai', countryCode: 'LK', latitude: 9.6372, longitude: 79.8994, region: NORTH, alt: ['வேலணை'] },
  { name: 'Pungudutivu', countryCode: 'LK', latitude: 9.5833, longitude: 79.8333, region: NORTH, alt: ['Punguduthivu', 'புங்குடுதீவு'] },
  { name: 'Nainativu', countryCode: 'LK', latitude: 9.6167, longitude: 79.7667, region: NORTH, alt: ['Nainatheevu', 'நயினாதீவு'] },
  { name: 'Delft', countryCode: 'LK', latitude: 9.5167, longitude: 79.6833, region: NORTH, alt: ['Neduntheevu', 'Nedunthivu', 'நெடுந்தீவு'] },
  // Vanni, Mannar and the east
  { name: 'Mullaitivu', countryCode: 'LK', latitude: 9.2671, longitude: 80.8142, region: NORTH, alt: ['Mullaitheevu', 'முல்லைத்தீவு'] },
  { name: 'Puthukkudiyiruppu', countryCode: 'LK', latitude: 9.3, longitude: 80.7, region: NORTH, alt: ['புதுக்குடியிருப்பு'] },
  { name: 'Mannar', countryCode: 'LK', latitude: 8.981, longitude: 79.9044, region: NORTH, alt: ['மன்னார்'] },
  { name: 'Madhu', countryCode: 'LK', latitude: 8.85, longitude: 80.2, region: NORTH, alt: ['Madu', 'மடு'] },
  { name: 'Eravur', countryCode: 'LK', latitude: 7.7667, longitude: 81.6, region: EAST, alt: ['ஏறாவூர்'] },
  { name: 'Kattankudy', countryCode: 'LK', latitude: 7.6833, longitude: 81.7333, region: EAST, alt: ['காத்தான்குடி'] },
  { name: 'Akkaraipattu', countryCode: 'LK', latitude: 7.2167, longitude: 81.85, region: EAST, alt: ['அக்கரைப்பற்று'] },
  { name: 'Thirukkovil', countryCode: 'LK', latitude: 7.1167, longitude: 81.85, region: EAST, alt: ['திருக்கோவில்'] },
  { name: 'Muttur', countryCode: 'LK', latitude: 8.45, longitude: 81.27, region: EAST, alt: ['Mutur', 'மூதூர்'] },
  // Diaspora neighbourhoods
  { name: 'Tooting', countryCode: 'GB', latitude: 51.4275, longitude: -0.168, region: 'England' },
  { name: 'Southall', countryCode: 'GB', latitude: 51.5111, longitude: -0.3756, region: 'England' },
];

/** GeoNames still uses some colonial-era names. Keyed by "country:GeoNames name". */
export const RENAMES: Record<string, string> = {
  'IN:Tanjore': 'Thanjavur',
  'IN:Tuticorin': 'Thoothukudi',
  'IN:Cochin': 'Kochi',
};

/**
 * Old names, short names and Tamil names people search by, keyed by
 * "country:name" as stored. The most populous place with that name gets them.
 */
export const ALIASES: Record<string, string[]> = {
  'IN:Chennai': ['Madras', 'சென்னை'],
  'IN:Puducherry': ['Pondicherry', 'Pondy', 'புதுச்சேரி'],
  'IN:Bengaluru': ['Bangalore'],
  'IN:Mumbai': ['Bombay'],
  'IN:Kolkata': ['Calcutta'],
  'IN:Thanjavur': ['Tanjore', 'தஞ்சாவூர்'],
  'IN:Tiruchirappalli': ['Trichy', 'Tiruchi', 'Trichinopoly', 'திருச்சி'],
  'IN:Thoothukudi': ['Tuticorin', 'தூத்துக்குடி'],
  'IN:Madurai': ['மதுரை'],
  'IN:Tirunelveli': ['Nellai', 'Tinnevelly', 'திருநெல்வேலி'],
  'IN:Nagercoil': ['நாகர்கோவில்'],
  'IN:Coimbatore': ['Kovai', 'கோயம்புத்தூர்'],
  'IN:Kumbakonam': ['கும்பகோணம்'],
  'IN:Rameswaram': ['Rameshwaram', 'இராமேஸ்வரம்'],
  'IN:Thiruvananthapuram': ['Trivandrum'],
  'IN:Kochi': ['Cochin'],
  'LK:Jaffna': ['Yalpanam', 'Yaalpaanam', 'யாழ்ப்பாணம்'],
  'LK:Point Pedro': ['Paruthithurai', 'பருத்தித்துறை'],
  'LK:Batticaloa': ['Mattakkalappu', 'Batti', 'மட்டக்களப்பு'],
  'LK:Trincomalee': ['Thirukonamalai', 'Trinco', 'திருகோணமலை'],
  'LK:Colombo': ['Kolumbu', 'கொழும்பு'],
  'LK:Vavuniya': ['வவுனியா'],
  'LK:Kilinochchi': ['கிளிநொச்சி'],
};
