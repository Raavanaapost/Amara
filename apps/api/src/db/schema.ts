/**
 * Database schema. The deceased person (a memorial) is the centre; everything
 * else hangs off it. Places carry PostGIS points for the world map and the
 * life journey. Cause of death lives in its own table, encrypted and private
 * by default.
 */
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  date,
  geometry,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const userRole = pgEnum('user_role', ['member', 'admin']);
export const placeKind = pgEnum('place_kind', ['country', 'region', 'city', 'town', 'village', 'locality']);
export const gender = pgEnum('gender', ['female', 'male', 'other', 'unspecified']);
export const datePrecision = pgEnum('date_precision', ['day', 'month', 'year']);
export const contentStatus = pgEnum('content_status', ['draft', 'pending', 'published', 'hidden', 'removed']);
export const memorialVisibility = pgEnum('memorial_visibility', ['public', 'unlisted']);
export const archiveTier = pgEnum('archive_tier', ['free', 'heritage', 'family']);
export const remembranceCalendar = pgEnum('remembrance_calendar', ['tamil_solar', 'gregorian']);
export const thithiReference = pgEnum('thithi_reference', ['aparahna', 'sunrise']);
export const repeatedThithi = pgEnum('repeated_thithi', ['second', 'first']);
export const remembranceKind = pgEnum('remembrance_kind', ['thivasam', 'death_anniversary']);
export const tributeKind = pgEnum('tribute_kind', ['message', 'lamp', 'flower']);
export const mediaKind = pgEnum('media_kind', ['photo', 'video', 'audio', 'document']);
export const mediaStatus = pgEnum('media_status', ['pending_upload', 'processing', 'published', 'hidden', 'removed']);
export const lifeEventKind = pgEnum('life_event_kind', [
  'born',
  'lived',
  'studied',
  'worked',
  'married',
  'migrated',
  'died',
  'rested',
  'other',
]);
export const noticeKind = pgEnum('notice_kind', ['obituary', 'remembrance', 'thank_you', 'funeral']);
export const causeCategory = pgEnum('cause_category', [
  'natural_old_age',
  'heart_disease',
  'stroke',
  'cancer',
  'infection',
  'respiratory',
  'kidney_liver',
  'diabetes',
  'road_accident',
  'other_accident',
  'conflict',
  'other',
  'prefer_not_to_say',
]);
export const causeVisibility = pgEnum('cause_visibility', ['private', 'family', 'public']);
export const partnerStatus = pgEnum('partner_status', ['partner', 'listed']);
export const templeChoice = pgEnum('temple_choice', ['listed', 'family_temple', 'any']);
export const bookingStatus = pgEnum('booking_status', [
  'pending_payment',
  'paid',
  'confirmed',
  'completed',
  'cancelled',
  'refunded',
]);
export const orderProduct = pgEnum('order_product', ['pooja_booking', 'heritage_archive', 'family_archive']);
export const paymentProvider = pgEnum('payment_provider', ['demo', 'stripe']);
export const orderStatus = pgEnum('order_status', ['pending', 'paid', 'failed', 'cancelled', 'refunded']);
export const reportStatus = pgEnum('report_status', ['open', 'resolved', 'dismissed']);
export const outboxStatus = pgEnum('outbox_status', ['logged', 'sent', 'failed']);

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    displayName: text('display_name').notNull(),
    role: userRole('role').notNull().default('member'),
    authProvider: text('auth_provider').notNull().default('local'),
    authProviderId: text('auth_provider_id'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('users_email_key').on(t.email)],
);

export const places = pgTable(
  'places',
  {
    id: id(),
    name: text('name').notNull(),
    asciiName: text('ascii_name').notNull(),
    /** Other names people search by, normalised and separated by "|": "madras|சென்னை". */
    altNames: text('alt_names'),
    kind: placeKind('kind').notNull().default('city'),
    region: text('region'),
    countryCode: text('country_code').notNull(),
    countryName: text('country_name').notNull(),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }).notNull(),
    timeZone: text('time_zone').notNull(),
    population: integer('population'),
    source: text('source').notNull().default('user'),
    sourceId: text('source_id'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    index('places_location_idx').using('gist', t.location),
    index('places_ascii_name_trgm_idx').using('gin', sql`${t.asciiName} gin_trgm_ops`),
    index('places_alt_names_trgm_idx').using('gin', sql`${t.altNames} gin_trgm_ops`),
    index('places_country_idx').on(t.countryCode),
    uniqueIndex('places_source_key').on(t.source, t.sourceId),
  ],
);

export const media = pgTable(
  'media',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references((): AnyPgColumn => persons.id, { onDelete: 'cascade' }),
    uploadedByUserId: uuid('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    kind: mediaKind('kind').notNull().default('photo'),
    storageKey: text('storage_key').notNull(),
    contentType: text('content_type').notNull(),
    bytes: bigint('bytes', { mode: 'number' }),
    width: integer('width'),
    height: integer('height'),
    variants: jsonb('variants').$type<Record<string, { key: string; width: number; height: number }>>(),
    caption: text('caption'),
    takenYear: smallint('taken_year'),
    sha256: text('sha256'),
    status: mediaStatus('status').notNull().default('pending_upload'),
    createdAt: createdAt(),
  },
  (t) => [index('media_person_idx').on(t.personId, t.createdAt)],
);

export const persons = pgTable(
  'persons',
  {
    id: id(),
    slug: text('slug').notNull(),
    fullName: text('full_name').notNull(),
    nameTamil: text('name_tamil'),
    nickname: text('nickname'),
    maidenName: text('maiden_name'),
    gender: gender('gender').notNull().default('unspecified'),
    birthDate: date('birth_date'),
    birthDatePrecision: datePrecision('birth_date_precision').notNull().default('day'),
    deathDate: date('death_date').notNull(),
    deathDatePrecision: datePrecision('death_date_precision').notNull().default('day'),
    deathTime: text('death_time'),
    birthPlaceId: uuid('birth_place_id').references(() => places.id),
    deathPlaceId: uuid('death_place_id').references(() => places.id),
    restingPlaceId: uuid('resting_place_id').references(() => places.id),
    restingPlaceNote: text('resting_place_note'),
    nativePlaceId: uuid('native_place_id').references(() => places.id),
    kulaDeivam: text('kula_deivam'),
    gothram: text('gothram'),
    nakshatram: smallint('nakshatram'),
    bio: text('bio'),
    portraitMediaId: uuid('portrait_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: contentStatus('status').notNull().default('published'),
    visibility: memorialVisibility('visibility').notNull().default('public'),
    archiveTier: archiveTier('archive_tier').notNull().default('free'),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id),
    searchText: text('search_text').notNull(),
    searchKey: text('search_key').notNull(),
    /** Fictional memorial loaded by the demo seed; shown with a "sample" banner. */
    isSample: boolean('is_sample').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('persons_slug_key').on(t.slug),
    index('persons_search_text_trgm_idx').using('gin', sql`${t.searchText} gin_trgm_ops`),
    index('persons_search_key_trgm_idx').using('gin', sql`${t.searchKey} gin_trgm_ops`),
    index('persons_death_place_idx').on(t.deathPlaceId),
    index('persons_published_idx').on(t.status, t.visibility, t.publishedAt),
    index('persons_owner_idx').on(t.ownerUserId),
  ],
);

export const deathDetails = pgTable('death_details', {
  personId: uuid('person_id')
    .primaryKey()
    .references(() => persons.id, { onDelete: 'cascade' }),
  deathAt: timestamp('death_at', { withTimezone: true }).notNull(),
  timeKnown: boolean('time_known').notNull(),
  timeZone: text('time_zone').notNull(),
  thithi: smallint('thithi').notNull(),
  paksha: text('paksha').notNull(),
  tamilMonth: smallint('tamil_month').notNull(),
  tamilDay: smallint('tamil_day').notNull(),
  nakshatram: smallint('nakshatram').notNull(),
  thithiStart: timestamp('thithi_start', { withTimezone: true }).notNull(),
  thithiEnd: timestamp('thithi_end', { withTimezone: true }).notNull(),
  nearThithiChange: boolean('near_thithi_change').notNull(),
  engineVersion: text('engine_version').notNull(),
  computedAt: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
});

export const remembranceRules = pgTable('remembrance_rules', {
  personId: uuid('person_id')
    .primaryKey()
    .references(() => persons.id, { onDelete: 'cascade' }),
  calendar: remembranceCalendar('calendar').notNull().default('tamil_solar'),
  thithiAt: thithiReference('thithi_at').notNull().default('aparahna'),
  whenTwice: repeatedThithi('when_twice').notNull().default('second'),
  ritesPlaceId: uuid('rites_place_id').references(() => places.id),
  updatedByUserId: uuid('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: updatedAt(),
});

export const remembranceDates = pgTable(
  'remembrance_dates',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    kind: remembranceKind('kind').notNull(),
    anniversary: integer('anniversary').notNull(),
    date: date('date').notNull(),
    tamilMonth: smallint('tamil_month'),
    tamilDay: smallint('tamil_day'),
    thithi: smallint('thithi'),
    notes: jsonb('notes').$type<string[]>().notNull().default([]),
    needsConfirmation: boolean('needs_confirmation').notNull().default(false),
    familyDate: date('family_date'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    confirmedByUserId: uuid('confirmed_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    uniqueIndex('remembrance_dates_key').on(t.personId, t.kind, t.anniversary),
    index('remembrance_dates_date_idx').on(t.date),
  ],
);

export const reminderSubscriptions = pgTable(
  'reminder_subscriptions',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    email: text('email').notNull(),
    name: text('name'),
    leadDays: integer('lead_days').array().notNull().default(sql`'{30,7,1}'::integer[]`),
    includeAncestorDays: boolean('include_ancestor_days').notNull().default(true),
    token: text('token').notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    unsubscribedAt: timestamp('unsubscribed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('reminder_subscriptions_person_email_key').on(t.personId, t.email),
    uniqueIndex('reminder_subscriptions_token_key').on(t.token),
  ],
);

export const reminderDeliveries = pgTable(
  'reminder_deliveries',
  {
    id: id(),
    subscriptionId: uuid('subscription_id')
      .notNull()
      .references(() => reminderSubscriptions.id, { onDelete: 'cascade' }),
    ref: text('ref').notNull(),
    targetDate: date('target_date').notNull(),
    leadDays: integer('lead_days').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('reminder_deliveries_key').on(t.subscriptionId, t.ref, t.targetDate, t.leadDays)],
);

export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: id(),
    to: text('to').notNull(),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    kind: text('kind').notNull(),
    status: outboxStatus('status').notNull(),
    error: text('error'),
    createdAt: createdAt(),
  },
  (t) => [index('email_outbox_created_idx').on(t.createdAt)],
);

export const tributes = pgTable(
  'tributes',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    authorUserId: uuid('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    authorEmail: text('author_email'),
    relationship: text('relationship'),
    kind: tributeKind('kind').notNull().default('message'),
    body: text('body').notNull().default(''),
    language: text('language').notNull().default('en'),
    status: contentStatus('status').notNull().default('pending'),
    createdAt: createdAt(),
  },
  (t) => [index('tributes_person_idx').on(t.personId, t.createdAt)],
);

export const lifeEvents = pgTable(
  'life_events',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    kind: lifeEventKind('kind').notNull(),
    title: text('title').notNull(),
    placeId: uuid('place_id').references(() => places.id),
    year: smallint('year'),
    story: text('story'),
    mediaId: uuid('media_id').references(() => media.id, { onDelete: 'set null' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('life_events_person_idx').on(t.personId, t.sortOrder)],
);

export const notices = pgTable(
  'notices',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    kind: noticeKind('kind').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    eventAt: timestamp('event_at', { withTimezone: true }),
    venue: text('venue'),
    address: text('address'),
    livestreamUrl: text('livestream_url'),
    status: contentStatus('status').notNull().default('published'),
    createdByUserId: uuid('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notices_person_idx').on(t.personId, t.publishedAt)],
);

export const causeOfDeath = pgTable('cause_of_death', {
  personId: uuid('person_id')
    .primaryKey()
    .references(() => persons.id, { onDelete: 'cascade' }),
  category: causeCategory('category').notNull(),
  detailEncrypted: text('detail_encrypted'),
  visibility: causeVisibility('visibility').notNull().default('private'),
  consentedByUserId: uuid('consented_by_user_id')
    .notNull()
    .references(() => users.id),
  consentedAt: timestamp('consented_at', { withTimezone: true }).notNull().defaultNow(),
});

export const temples = pgTable(
  'temples',
  {
    id: id(),
    name: text('name').notNull(),
    deity: text('deity'),
    placeId: uuid('place_id').references(() => places.id),
    address: text('address'),
    location: geometry('location', { type: 'point', mode: 'xy', srid: 4326 }),
    partnerStatus: partnerStatus('partner_status').notNull().default('listed'),
    website: text('website'),
    description: text('description'),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index('temples_location_idx').using('gist', t.location)],
);

export const poojaPackages = pgTable(
  'pooja_packages',
  {
    id: id(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    nameTamil: text('name_tamil'),
    description: text('description').notNull(),
    includes: jsonb('includes').$type<string[]>().notNull().default([]),
    /** Price in minor units per currency, e.g. { USD: 9500, INR: 400100 }. */
    prices: jsonb('prices').$type<Record<string, number>>().notNull(),
    proof: text('proof').notNull(),
    active: boolean('active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [uniqueIndex('pooja_packages_code_key').on(t.code)],
);

export const orders = pgTable(
  'orders',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    product: orderProduct('product').notNull(),
    personId: uuid('person_id').references(() => persons.id, { onDelete: 'set null' }),
    bookingId: uuid('booking_id'),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    provider: paymentProvider('provider').notNull(),
    providerSessionId: text('provider_session_id'),
    providerPaymentId: text('provider_payment_id'),
    status: orderStatus('status').notNull().default('pending'),
    description: text('description').notNull(),
    metadata: jsonb('metadata').$type<Record<string, string>>().notNull().default({}),
    createdAt: createdAt(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (t) => [
    index('orders_user_idx').on(t.userId, t.createdAt),
    uniqueIndex('orders_provider_session_key').on(t.providerSessionId),
  ],
);

export const poojaBookings = pgTable(
  'pooja_bookings',
  {
    id: id(),
    reference: text('reference').notNull(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    packageId: uuid('package_id')
      .notNull()
      .references(() => poojaPackages.id),
    templeChoice: templeChoice('temple_choice').notNull(),
    templeId: uuid('temple_id').references(() => temples.id),
    familyTempleName: text('family_temple_name'),
    familyTempleTown: text('family_temple_town'),
    requestedDate: date('requested_date').notNull(),
    sankalpam: jsonb('sankalpam')
      .$type<{
        deceasedName: string;
        gothram?: string;
        nakshatram?: string;
        performedBy?: string;
        familyMembers?: string[];
        notes?: string;
      }>()
      .notNull(),
    contactName: text('contact_name').notNull(),
    contactEmail: text('contact_email').notNull(),
    contactPhone: text('contact_phone'),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    status: bookingStatus('status').notNull().default('pending_payment'),
    orderId: uuid('order_id').references(() => orders.id),
    proofMediaIds: jsonb('proof_media_ids').$type<string[]>().notNull().default([]),
    adminNote: text('admin_note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('pooja_bookings_reference_key').on(t.reference),
    index('pooja_bookings_user_idx').on(t.userId, t.createdAt),
    index('pooja_bookings_status_idx').on(t.status, t.requestedDate),
  ],
);

export const archives = pgTable(
  'archives',
  {
    id: id(),
    personId: uuid('person_id')
      .notNull()
      .references(() => persons.id, { onDelete: 'cascade' }),
    tier: archiveTier('tier').notNull(),
    orderId: uuid('order_id').references(() => orders.id),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    quotaBytes: bigint('quota_bytes', { mode: 'number' }).notNull(),
    custodianUserId: uuid('custodian_user_id')
      .notNull()
      .references(() => users.id),
    successorName: text('successor_name'),
    successorEmail: text('successor_email'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('archives_person_key').on(t.personId)],
);

export const reports = pgTable(
  'reports',
  {
    id: id(),
    targetType: text('target_type').notNull(),
    targetId: uuid('target_id').notNull(),
    personId: uuid('person_id').references(() => persons.id, { onDelete: 'cascade' }),
    reporterUserId: uuid('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
    reporterEmail: text('reporter_email'),
    reason: text('reason').notNull(),
    status: reportStatus('status').notNull().default('open'),
    resolvedByUserId: uuid('resolved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('reports_status_idx').on(t.status, t.createdAt)],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: uuid('target_id'),
    detail: jsonb('detail').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('audit_log_target_idx').on(t.targetType, t.targetId, t.createdAt)],
);
