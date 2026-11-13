/** Shapes of the API's responses, as the website uses them. */

export interface Bilingual {
  en: string;
  ta: string;
}

export interface Place {
  id: string;
  name: string;
  region: string | null;
  countryCode: string;
  countryName: string;
  label: string;
  latitude: number;
  longitude: number;
  timeZone: string;
}

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  role: 'member' | 'admin';
}

export interface MemorialCard {
  id: string;
  slug: string;
  fullName: string;
  nameTamil: string | null;
  birthYear: number | null;
  deathYear: number;
  deathDate: string;
  deathPlace: { id: string; name: string; countryName: string } | null;
  portraitUrl: string | null;
  publishedAt: string | null;
  isSample: boolean;
  /** Only on the memorials a person looks after. */
  archivedUntil?: string | null;
}

export interface Photo {
  id: string;
  caption: string | null;
  takenYear: number | null;
  width: number | null;
  height: number | null;
  thumbUrl: string;
  mediumUrl: string;
  largeUrl: string;
  createdAt: string;
}

/** Where the browser sends a photo, as given by the API. */
export interface UploadTarget {
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
  /** When set, a larger file goes in parts of at most this many bytes. */
  partBytes?: number;
}

export interface Tribute {
  id: string;
  kind: 'message' | 'lamp' | 'flower';
  authorName: string;
  relationship: string | null;
  body: string;
  language: string;
  status: string;
  createdAt: string;
}

export interface TributeCounts {
  lamp: number;
  flower: number;
  message: number;
  pending: number;
}

export interface Observance {
  kind: string;
  name: string;
  nameTa: string;
  date: string;
  endDate?: string;
  description: string;
}

export interface RemembranceDate {
  date: string;
  weekday: string;
  anniversary: number;
  kind: 'thivasam' | 'death_anniversary';
  tamilDate: string | null;
  notes: string[];
  needsConfirmation: boolean;
  familyDate: string | null;
  confirmed: boolean;
}

export interface DeathDetails {
  thithi: number;
  thithiName: Bilingual;
  paksha: 'shukla' | 'krishna';
  pakshaName: Bilingual & { sanskrit: string };
  tamilMonth: number;
  tamilMonthName: Bilingual;
  tamilDay: number;
  nakshatram: number;
  nakshatramName: Bilingual;
  thithiStart: string;
  thithiEnd: string;
  nearThithiChange: boolean;
  deathAt: string;
  timeKnown: boolean;
}

export type Calendar = 'tamil_solar' | 'gregorian';
export type ThithiAt = 'aparahna' | 'sunrise';
export type WhenTwice = 'second' | 'first';

export interface Remembrance {
  available: boolean;
  missing: string[];
  death: DeathDetails | null;
  rule: { calendar: Calendar; thithiAt: ThithiAt; whenTwice: WhenTwice; ritesPlace: Place | null; isDefault: boolean };
  upcoming: RemembranceDate[];
  nextAnniversary: RemembranceDate | null;
  ancestorDays: Observance[];
}

export interface JourneyStop {
  kind: string;
  title: string;
  year: number | null;
  place: Place;
  story: string | null;
}

export interface LifeEvent {
  id: string;
  kind: 'born' | 'lived' | 'studied' | 'worked' | 'married' | 'migrated' | 'died' | 'rested' | 'other';
  title: string;
  year: number | null;
  story: string | null;
  sortOrder: number;
  place: Place | null;
}

export interface Notice {
  id: string;
  kind: 'obituary' | 'remembrance' | 'thank_you' | 'funeral';
  title: string;
  body: string;
  eventAt: string | null;
  venue: string | null;
  address: string | null;
  livestreamUrl: string | null;
  publishedAt: string;
}

export interface Memorial {
  id: string;
  slug: string;
  fullName: string;
  nameTamil: string | null;
  nickname: string | null;
  maidenName: string | null;
  gender: 'female' | 'male' | 'other' | 'unspecified';
  birthDate: string | null;
  deathDate: string;
  deathTime: string | null;
  birthYear: number | null;
  deathYear: number;
  age: number | null;
  birthPlace: Place | null;
  deathPlace: Place | null;
  restingPlace: Place | null;
  restingPlaceNote: string | null;
  nativePlace: Place | null;
  kulaDeivam: string | null;
  gothram: string | null;
  nakshatram: ({ index: number } & Bilingual) | null;
  bio: string | null;
  portrait: Photo | null;
  photos: Photo[];
  notices: Notice[];
  lifeEvents: LifeEvent[];
  journey: JourneyStop[];
  tributes: { items: Tribute[]; counts: TributeCounts };
  remembrance: Remembrance;
  archive: { tier: 'free' | 'heritage' | 'family'; startsOn: string; endsOn: string } | null;
  causeOfDeath: { category: string; label: string; visibility: 'private' | 'family' | 'public'; detail: string | null } | null;
  visibility: 'public' | 'unlisted';
  status: string;
  isSample: boolean;
  viewer: { signedIn: boolean; canEdit: boolean; isOwner: boolean };
  createdAt: string;
  updatedAt: string;
}

export interface MapSummary {
  total: number;
  countries: { countryCode: string; countryName: string; longitude: number; latitude: number; count: number }[];
  places: GeoJSON.FeatureCollection<GeoJSON.Point, { id: string; name: string; countryName: string; count: number }>;
}

export interface PoojaPackage {
  id: string;
  code: string;
  name: string;
  nameTamil: string | null;
  description: string;
  includes: string[];
  prices: Record<string, number>;
  proof: string;
  sortOrder: number;
}

export interface Temple {
  id: string;
  name: string;
  deity: string | null;
  description: string | null;
  partnerStatus: 'partner' | 'listed';
  town: string | null;
  latitude: number | null;
  longitude: number | null;
}

export type BookingStatus = 'pending_payment' | 'paid' | 'confirmed' | 'completed' | 'cancelled' | 'refunded';

export interface Booking {
  id: string;
  reference: string;
  status: BookingStatus;
  statusText: string;
  memorial: { id: string; slug: string; fullName: string };
  package: { code: string; name: string; proof: string };
  temple: string;
  templeChoice: 'listed' | 'family_temple' | 'any';
  requestedDate: string;
  sankalpam: { deceasedName: string; gothram?: string; nakshatram?: string; performedBy?: string; familyMembers?: string[]; notes?: string };
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  amount: string;
  adminNote: string | null;
  proof: Photo[];
  createdAt: string;
}

export interface OrderSummary {
  id: string;
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  product: 'pooja_booking' | 'heritage_archive' | 'family_archive';
  provider: 'demo' | 'stripe';
  description: string;
  amount: string;
  memorial: { slug: string; fullName: string } | null;
  bookingReference: string | null;
}

export interface ArchivePlan {
  tier: 'heritage' | 'family';
  name: string;
  people: number;
  storageGb: number;
  features: string[];
  prices: { currency: string; amount: string; minor: number }[];
}

export interface ReminderSubscription {
  id: string;
  token: string;
  confirmedAt: string | null;
  leadDays: number[];
  slug: string;
  fullName: string;
}

export interface ThithiResult {
  death: DeathDetails;
  deathPlace: Place;
  ritesPlace: Place;
  upcoming: RemembranceDate[];
  nextAnniversary: RemembranceDate | null;
  ancestorDays: Observance[];
}
