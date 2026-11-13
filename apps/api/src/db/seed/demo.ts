/**
 * Sample data for local development: two accounts, the fictional memorials in
 * sample-memorials.ts with tributes and notices, a paid pooja booking, a
 * 100-year archive and confirmed reminders. Runs the real services, so the
 * remembrance dates are computed exactly as for a family's memorial.
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { eq } from 'drizzle-orm';
import { upcomingObservances } from '@amara/thithi';
import { AppModule } from '../../app.module.js';
import { ArchiveService } from '../../archive/archive.service.js';
import { AuthService } from '../../auth/auth.service.js';
import type { SessionUser } from '../../common/session.js';
import { MemorialsService } from '../../memorials/memorials.service.js';
import { PaymentsService } from '../../payments/payments.service.js';
import { PoojasService } from '../../poojas/poojas.service.js';
import { RemembranceService } from '../../remembrance/remembrance.service.js';
import { RemindersService } from '../../reminders/reminders.service.js';
import { DB, type Db } from '../db.module.js';
import { persons, poojaBookings, reminderSubscriptions, temples, tributes, users } from '../schema.js';
import { findPlace } from './places.js';
import { LAMP_NAMES, SAMPLE_MEMORIALS, type SampleMemorial } from './sample-memorials.js';

type Log = (message: string) => void;

export const DEMO_ACCOUNTS = {
  // A hosted preview sets its own staff password, so the public default cannot open the staff page there.
  admin: { email: 'admin@example.com', password: process.env.DEMO_ADMIN_PASSWORD || 'amara-admin-demo', displayName: 'Amara admin (sample)' },
  family: { email: 'family@example.com', password: 'amara-family-demo', displayName: 'Meena Sivapalan (sample)' },
};

const DAY_MS = 86_400_000;

async function account(db: Db, auth: AuthService, which: keyof typeof DEMO_ACCOUNTS, role: 'admin' | 'member'): Promise<SessionUser> {
  const { email, password, displayName } = DEMO_ACCOUNTS[which];
  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  const user = existing
    ? { id: existing.id, email: existing.email, displayName: existing.displayName, role: existing.role }
    : await auth.signUp({ email, password, displayName });
  if (user.role !== role) await db.update(users).set({ role }).where(eq(users.id, user.id));
  return { ...user, role };
}

function orderIdFrom(checkoutUrl: string): string {
  const id = new URL(checkoutUrl, 'http://localhost').searchParams.get('order');
  if (!id) throw new Error(`No order in ${checkoutUrl}`);
  return id;
}

/** Spreads tribute times between the death (or four months ago, if later) and now. */
function tributeTimes(deathDate: string, count: number): Date[] {
  const now = Date.now();
  const start = Math.max(Date.parse(`${deathDate}T12:00:00Z`) + DAY_MS / 2, now - 120 * DAY_MS);
  const span = Math.max(now - start, DAY_MS);
  return Array.from({ length: count }, (_, i) => new Date(start + (span * (i + 0.5)) / count));
}

async function createSample(
  db: Db,
  services: { memorials: MemorialsService; remembrance: RemembranceService },
  sample: SampleMemorial,
  owner: SessionUser,
): Promise<{ id: string; slug: string }> {
  const place = async ([name, country]: [string, string]): Promise<string> => {
    const id = await findPlace(db, name, country);
    if (!id) throw new Error(`Sample place not found: ${name}, ${country}`);
    return id;
  };
  const created = await services.memorials.create(
    {
      fullName: sample.fullName,
      nameTamil: sample.nameTamil,
      gender: sample.gender,
      birthDate: sample.birthDate,
      birthPlaceId: await place(sample.birthPlace),
      deathDate: sample.deathDate,
      deathTime: sample.deathTime,
      deathPlaceId: await place(sample.deathPlace),
      restingPlaceId: await place(sample.restingPlace ?? sample.deathPlace),
      restingPlaceNote: sample.restingPlaceNote,
      nativePlaceId: await place(sample.birthPlace),
      ritesPlaceId: sample.ritesPlace ? await place(sample.ritesPlace) : undefined,
      kulaDeivam: sample.kulaDeivam,
      bio: sample.bio,
      obituary: sample.obituary,
      visibility: 'public',
      causeOfDeath: sample.causeOfDeath ? { ...sample.causeOfDeath, consent: true } : undefined,
    },
    owner,
  );
  await db.update(persons).set({ isSample: true }).where(eq(persons.id, created.id));

  if (sample.calendar === 'gregorian') {
    const rule = await services.remembrance.ruleFor(created.id);
    await services.remembrance.updateRule(
      created.id,
      { calendar: 'gregorian', thithiAt: rule.thithiAt, whenTwice: rule.whenTwice, ritesPlaceId: rule.ritesPlaceId },
      owner.id,
    );
  }
  for (const event of sample.events) {
    await services.memorials.addLifeEvent(
      created.id,
      { kind: event.kind, title: event.title, placeId: await place(event.place), year: event.year, story: event.story },
      owner,
    );
  }
  for (const notice of sample.notices ?? []) {
    await services.memorials.addNotice(created.id, { ...notice, eventAt: notice.eventAt ?? null }, owner);
  }

  const lampAuthors = Array.from({ length: sample.lamps }, (_, i) => LAMP_NAMES[(i * 7 + sample.fullName.length) % LAMP_NAMES.length]!);
  const times = tributeTimes(sample.deathDate, sample.lamps + sample.messages.length);
  const rows: (typeof tributes.$inferInsert)[] = [
    ...lampAuthors.map((authorName) => ({ kind: 'lamp' as const, authorName, body: '' })),
    ...sample.messages.map((m) => ({ kind: m.kind ?? ('message' as const), authorName: m.authorName, relationship: m.relationship ?? null, body: m.body })),
  ].map((t, i) => ({
    ...t,
    personId: created.id,
    language: /[஀-௿]/.test(t.body) ? 'ta' : 'en',
    status: 'published' as const,
    createdAt: times[i]!,
  }));
  await db.insert(tributes).values(rows);
  return created;
}

export async function seedDemo(log: Log): Promise<void> {
  if (process.env.NODE_ENV === 'production') throw new Error('Sample memorials are for development only');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const db = app.get<Db>(DB);
    const samples = await db.$count(persons, eq(persons.isSample, true));
    if (samples > 0) {
      log(`Demo: ${samples} sample memorials already loaded`);
      return;
    }
    const auth = app.get(AuthService);
    const memorials = app.get(MemorialsService);
    const remembrance = app.get(RemembranceService);
    const admin = await account(db, auth, 'admin', 'admin');
    const family = await account(db, auth, 'family', 'member');

    const created = new Map<string, { id: string; slug: string }>();
    for (const sample of SAMPLE_MEMORIALS) {
      created.set(sample.fullName, await createSample(db, { memorials, remembrance }, sample, family));
    }
    log(`Demo: ${created.size} sample memorials with tributes`);

    // An anonymous message waiting for the family to approve it.
    const arul = created.get('Ponnambalam Arulampalam')!;
    await db.insert(tributes).values({
      personId: arul.id,
      authorName: 'An old friend from Hartley days',
      body: 'We played cricket on the beach at Point Pedro in 1956. Rest well, Arul.',
      status: 'pending',
    });

    // A paid thivasam booking at Nallur, confirmed by the admin.
    const payments = app.get(PaymentsService);
    const poojas = app.get(PoojasService);
    const thangamma = created.get('Thangamma Rasiah')!;
    const next = (await remembrance.view(thangamma.id)).upcoming[0];
    const [nallur] = await db.select({ id: temples.id }).from(temples).where(eq(temples.name, 'Nallur Kandaswamy Kovil')).limit(1);
    if (next && nallur) {
      const booking = await poojas.book(
        {
          personId: thangamma.id,
          packageCode: 'thivasam',
          templeChoice: 'listed',
          templeId: nallur.id,
          requestedDate: next.date,
          currency: 'GBP',
          sankalpam: { deceasedName: 'Thangamma Rasiah', performedBy: 'Her son, Rasiah Kumaran', familyMembers: ['Nila', 'Ravi'] },
          contactName: family.displayName,
          contactEmail: family.email,
        },
        family,
      );
      await payments.completeDemo(orderIdFrom(booking.checkoutUrl), family);
      const [row] = await db.select({ id: poojaBookings.id }).from(poojaBookings).where(eq(poojaBookings.reference, booking.reference));
      await poojas.setStatus(row!.id, 'confirmed', 'Priest booked for the afternoon rite.', admin);
      log(`Demo: thivasam booking ${booking.reference} for ${next.date}, paid and confirmed`);
    }

    // Amavasai tharpanam at Rameswaram on the next ancestors' day, paid and waiting for the team.
    const ganesh = created.get('Ganesh Venkatesan')!;
    const ancestorDay = upcomingObservances(new Date().toISOString().slice(0, 10), { latitude: 9.2881, longitude: 79.3174, timeZone: 'Asia/Kolkata' }, 1)[0];
    const [rameswaram] = await db.select({ id: temples.id }).from(temples).where(eq(temples.name, 'Ramanathaswamy Temple')).limit(1);
    if (ancestorDay && rameswaram) {
      const booking = await poojas.book(
        {
          personId: ganesh.id,
          packageCode: 'tharpanam',
          templeChoice: 'listed',
          templeId: rameswaram.id,
          requestedDate: ancestorDay.date,
          currency: 'USD',
          sankalpam: { deceasedName: 'Ganesh Venkatesan', performedBy: 'His son, Arjun' },
          contactName: family.displayName,
          contactEmail: family.email,
        },
        family,
      );
      await payments.completeDemo(orderIdFrom(booking.checkoutUrl), family);
      log(`Demo: tharpanam booking ${booking.reference} for ${ancestorDay.name}, ${ancestorDay.date}`);
    }

    // A memorial kept for 100 years.
    const archive = app.get(ArchiveService);
    const sivapalan = created.get('Kanagaratnam Sivapalan')!;
    const order = await archive.purchase(
      { personId: sivapalan.id, tier: 'heritage', currency: 'CAD', successorName: 'Kannan Sivapalan' },
      family,
    );
    await payments.completeDemo(order.orderId, family);
    log('Demo: Kanagaratnam Sivapalan archived for 100 years');

    // Yearly reminders, already confirmed.
    const reminders = app.get(RemindersService);
    for (const memorial of [thangamma, sivapalan]) {
      await reminders.subscribe(memorial.id, { email: family.email, name: 'Meena' }, family);
    }
    await db.update(reminderSubscriptions).set({ confirmedAt: new Date() }).where(eq(reminderSubscriptions.email, family.email));

    log(`Demo accounts: ${DEMO_ACCOUNTS.family.email} / ${DEMO_ACCOUNTS.family.password} (family), ${DEMO_ACCOUNTS.admin.email} / ${DEMO_ACCOUNTS.admin.password} (admin)`);
  } finally {
    await app.close();
  }
}
