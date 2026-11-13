import {
  addDays,
  civilDateOf,
  diffDays,
  tamilMonthName,
  thithiLabel,
  upcomingObservances,
  type Observance,
  type Place,
} from '@amara/thithi';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { and, asc, eq, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { randomToken } from '../common/crypto.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import {
  media,
  persons,
  places,
  reminderDeliveries,
  reminderSubscriptions,
  remembranceDates,
  remembranceRules,
} from '../db/schema.js';
import { formatLongDate, renderEmail } from '../mail/templates.js';
import { MailService } from '../mail/mail.service.js';
import { StorageService } from '../media/storage.service.js';
import { DEFAULT_RITES_PLACE } from '../remembrance/remembrance.service.js';

const OBSERVANCE_LEADS = [7, 1];

interface PersonForEmail {
  id: string;
  slug: string;
  fullName: string;
  photoUrl: string | null;
  ritesPlace: (Place & { name: string }) | null;
  calendar: 'tamil_solar' | 'gregorian';
}

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
    private readonly mail: MailService,
    private readonly storage: StorageService,
  ) {}

  async subscribe(
    personId: string,
    input: { email: string; name?: string; leadDays?: number[]; includeAncestorDays?: boolean },
    user: SessionUser | undefined,
  ): Promise<{ status: 'confirmation_sent' | 'already_subscribed' }> {
    const person = await this.personForEmail(personId);
    const leadDays = [...new Set(input.leadDays ?? [30, 7, 1])].sort((a, b) => b - a);
    const [row] = await this.db
      .insert(reminderSubscriptions)
      .values({
        personId,
        userId: user?.id ?? null,
        email: input.email,
        name: input.name ?? null,
        leadDays,
        includeAncestorDays: input.includeAncestorDays ?? true,
        token: randomToken(),
      })
      .onConflictDoUpdate({
        target: [reminderSubscriptions.personId, reminderSubscriptions.email],
        set: {
          name: input.name ?? null,
          leadDays,
          includeAncestorDays: input.includeAncestorDays ?? true,
          unsubscribedAt: null,
          userId: user?.id ?? sql`${reminderSubscriptions.userId}`,
        },
      })
      .returning();
    if (row!.confirmedAt) return { status: 'already_subscribed' };

    const confirmUrl = `${this.env.APP_URL}/reminders/confirm?token=${row!.token}`;
    const { html, text } = renderEmail({
      preheader: `Confirm yearly reminders for ${person.fullName}`,
      heading: `Remember ${person.fullName} every year`,
      photoUrl: person.photoUrl,
      paragraphs: [
        `Please confirm that you would like Amara to remind you before ${person.fullName}'s yearly remembrance day${person.calendar === 'tamil_solar' ? ' (thivasam)' : ''}.`,
        `We will write ${leadDays.map((d) => (d === 0 ? 'on the day' : `${d} day${d === 1 ? '' : 's'} before`)).join(', ')}${input.includeAncestorDays === false ? '' : ', and before Mahalaya, Aadi and Thai Amavasai'}.`,
      ],
      buttons: [{ label: 'Confirm reminders', url: confirmUrl }],
      footer: 'If you did not ask for this, you can ignore this email and nothing will be sent.',
    });
    await this.mail.send({ to: input.email, subject: `Confirm reminders for ${person.fullName}`, html, text, kind: 'reminder.confirm' });
    return { status: 'confirmation_sent' };
  }

  async confirm(token: string) {
    const sub = await this.db.query.reminderSubscriptions.findFirst({ where: eq(reminderSubscriptions.token, token) });
    if (!sub) throw new NotFoundException('This link is not valid any more');
    if (!sub.confirmedAt || sub.unsubscribedAt) {
      await this.db
        .update(reminderSubscriptions)
        .set({ confirmedAt: new Date(), unsubscribedAt: null })
        .where(eq(reminderSubscriptions.id, sub.id));
    }
    const person = await this.personForEmail(sub.personId);
    const next = await this.nextDate(person);
    return { slug: person.slug, fullName: person.fullName, nextDate: next?.date ?? null };
  }

  async unsubscribe(token: string) {
    const sub = await this.db.query.reminderSubscriptions.findFirst({ where: eq(reminderSubscriptions.token, token) });
    if (!sub) throw new NotFoundException('This link is not valid any more');
    await this.db.update(reminderSubscriptions).set({ unsubscribedAt: new Date() }).where(eq(reminderSubscriptions.id, sub.id));
    const person = await this.personForEmail(sub.personId);
    return { slug: person.slug, fullName: person.fullName };
  }

  async listForUser(user: SessionUser) {
    const rows = await this.db
      .select({
        id: reminderSubscriptions.id,
        token: reminderSubscriptions.token,
        confirmedAt: reminderSubscriptions.confirmedAt,
        leadDays: reminderSubscriptions.leadDays,
        slug: persons.slug,
        fullName: persons.fullName,
      })
      .from(reminderSubscriptions)
      .innerJoin(persons, eq(persons.id, reminderSubscriptions.personId))
      .where(and(eq(reminderSubscriptions.email, user.email), isNull(reminderSubscriptions.unsubscribedAt)));
    return rows.map((r) => ({ ...r, confirmedAt: r.confirmedAt?.toISOString() ?? null }));
  }

  @Cron(process.env.REMINDERS_CRON ?? '0 2 * * *', { name: 'daily-reminders', timeZone: 'UTC' })
  async scheduled(): Promise<void> {
    if (!this.env.REMINDERS_ENABLED) return;
    const result = await this.runDaily();
    this.logger.log(`Daily reminders: ${result.remembrance} remembrance, ${result.ancestorDays} ancestor-day emails`);
  }

  /**
   * Sends every reminder due today. Safe to run more than once, or on several
   * servers at the same time: each delivery is recorded under a unique key
   * before its email goes out.
   */
  async runDaily(today = new Date().toISOString().slice(0, 10)): Promise<{ remembrance: number; ancestorDays: number }> {
    let remembrance = 0;
    const leads = await this.db
      .selectDistinct({ lead: sql<number>`unnest(${reminderSubscriptions.leadDays})` })
      .from(reminderSubscriptions)
      .where(and(isNotNull(reminderSubscriptions.confirmedAt), isNull(reminderSubscriptions.unsubscribedAt)));

    for (const { lead } of leads) {
      const target = addDays(today, Number(lead));
      const due = await this.db
        .select({ sub: reminderSubscriptions, date: remembranceDates })
        .from(reminderSubscriptions)
        .innerJoin(persons, and(eq(persons.id, reminderSubscriptions.personId), eq(persons.status, 'published')))
        .innerJoin(remembranceRules, eq(remembranceRules.personId, persons.id))
        .innerJoin(
          remembranceDates,
          and(
            eq(remembranceDates.personId, persons.id),
            sql`coalesce(${remembranceDates.familyDate}, ${remembranceDates.date}) = ${target}`,
            sql`${remembranceDates.kind}::text = CASE WHEN ${remembranceRules.calendar} = 'tamil_solar' THEN 'thivasam' ELSE 'death_anniversary' END`,
          ),
        )
        .where(
          and(
            isNotNull(reminderSubscriptions.confirmedAt),
            isNull(reminderSubscriptions.unsubscribedAt),
            sql`${Number(lead)} = ANY(${reminderSubscriptions.leadDays})`,
          ),
        );
      for (const { sub, date } of due) {
        if (!(await this.claim(sub.id, date.id, target, Number(lead)))) continue;
        await this.sendRemembrance(sub, date, Number(lead));
        remembrance++;
      }
    }

    const ancestorDays = await this.sendAncestorDays(today);
    return { remembrance, ancestorDays };
  }

  private async claim(subscriptionId: string, ref: string, targetDate: string, leadDays: number): Promise<boolean> {
    const inserted = await this.db
      .insert(reminderDeliveries)
      .values({ subscriptionId, ref, targetDate, leadDays })
      .onConflictDoNothing()
      .returning({ id: reminderDeliveries.id });
    return inserted.length > 0;
  }

  private async sendRemembrance(
    sub: typeof reminderSubscriptions.$inferSelect,
    date: typeof remembranceDates.$inferSelect,
    lead: number,
  ): Promise<void> {
    const person = await this.personForEmail(sub.personId);
    const day = date.familyDate ?? date.date;
    const isThivasam = date.kind === 'thivasam';
    const when = lead === 0 ? 'today' : lead === 1 ? 'tomorrow' : `in ${lead} days`;
    const what = isThivasam ? 'thivasam' : 'remembrance day';
    const facts: [string, string][] = [['Date', formatLongDate(day)]];
    if (isThivasam && date.tamilMonth !== null && date.thithi !== null) {
      facts.push(['Tamil date', `${tamilMonthName(date.tamilMonth).en} ${date.tamilDay}`]);
      const label = thithiLabel(date.thithi);
      facts.push(['Thithi', `${label.en} (${label.ta})`]);
    }
    if (person.ritesPlace) facts.push(['Worked out for', person.ritesPlace.name]);
    const { html, text } = renderEmail({
      preheader: `${person.fullName}'s ${what} is ${when}`,
      heading: `${person.fullName}'s ${what} is ${when}`,
      photoUrl: person.photoUrl,
      paragraphs: [
        lead === 0
          ? `Today the family remembers ${person.fullName}.`
          : `This is a gentle reminder that ${person.fullName}'s yearly ${what} falls ${when}.`,
        ...(isThivasam
          ? ['Temples that follow the traditional Vakya panchangam can differ by a day, so please check the date with your priest.']
          : []),
      ],
      facts,
      buttons: [
        { label: 'Book a pooja', url: `${this.env.APP_URL}/pooja/book?memorial=${person.slug}&date=${day}` },
        { label: 'Visit the memorial', url: `${this.env.APP_URL}/m/${person.slug}` },
      ],
      footer: `You receive these reminders because you asked to remember ${person.fullName} on Amara.`,
      unsubscribeUrl: `${this.env.APP_URL}/reminders/unsubscribe?token=${sub.token}`,
    });
    await this.mail.send({
      to: sub.email,
      subject: `${person.fullName}'s ${what}: ${formatLongDate(day)}`,
      html,
      text,
      kind: `reminder.${date.kind}`,
      listUnsubscribe: `${this.env.APP_URL}/api/reminders/one-click-unsubscribe?token=${sub.token}`,
    });
  }

  /** Mahalaya, Aadi and Thai Amavasai: one email per person, listing everyone they remember. */
  private async sendAncestorDays(today: string): Promise<number> {
    const subs = await this.db
      .select()
      .from(reminderSubscriptions)
      .where(
        and(
          isNotNull(reminderSubscriptions.confirmedAt),
          isNull(reminderSubscriptions.unsubscribedAt),
          eq(reminderSubscriptions.includeAncestorDays, true),
        ),
      )
      .orderBy(asc(reminderSubscriptions.createdAt));
    const byEmail = new Map<string, (typeof subs)[number][]>();
    for (const s of subs) byEmail.set(s.email, [...(byEmail.get(s.email) ?? []), s]);

    const observancesCache = new Map<string, Observance[]>();
    let sent = 0;
    for (const [email, list] of byEmail) {
      const first = list[0]!;
      const people = await Promise.all(list.map((s) => this.personForEmail(s.personId)));
      const place = people[0]?.ritesPlace ?? { ...DEFAULT_RITES_PLACE, name: 'Chennai' };
      const key = `${place.latitude},${place.longitude},${place.timeZone}`;
      if (!observancesCache.has(key)) {
        observancesCache.set(key, upcomingObservances(today, place, 4));
      }
      for (const o of observancesCache.get(key)!) {
        if (o.kind === 'mahalaya_paksham') continue;
        const lead = diffDays(o.date, today);
        if (!OBSERVANCE_LEADS.includes(lead)) continue;
        if (!(await this.claim(first.id, `observance:${o.kind}`, o.date, lead))) continue;
        const names = people.map((p) => p.fullName);
        const { html, text } = renderEmail({
          preheader: `${o.name} is ${lead === 1 ? 'tomorrow' : `in ${lead} days`}`,
          heading: `${o.name} is on ${formatLongDate(o.date)}`,
          paragraphs: [
            o.description,
            `It is a day to remember ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`} and all the ancestors of the family.`,
          ],
          facts: [
            ['Date', formatLongDate(o.date)],
            ['In Tamil', o.nameTa],
            ['Worked out for', place.name],
          ],
          buttons: [
            { label: 'Book a tharpanam', url: `${this.env.APP_URL}/pooja/book?memorial=${people[0]!.slug}&date=${o.date}&package=tharpanam` },
          ],
          footer: 'You receive these reminders because you asked Amara to remind you of remembrance days.',
          unsubscribeUrl: `${this.env.APP_URL}/reminders/unsubscribe?token=${first.token}`,
        });
        await this.mail.send({
          to: email,
          subject: `${o.name}: ${formatLongDate(o.date)}`,
          html,
          text,
          kind: `reminder.${o.kind}`,
          listUnsubscribe: `${this.env.APP_URL}/api/reminders/one-click-unsubscribe?token=${first.token}`,
        });
        sent++;
      }
    }
    return sent;
  }

  private async nextDate(person: PersonForEmail) {
    const today = civilDateOf(new Date(), person.ritesPlace?.timeZone ?? 'UTC');
    const [row] = await this.db
      .select()
      .from(remembranceDates)
      .where(
        and(
          eq(remembranceDates.personId, person.id),
          inArray(remembranceDates.kind, [person.calendar === 'tamil_solar' ? 'thivasam' : 'death_anniversary']),
          gte(remembranceDates.date, today),
        ),
      )
      .orderBy(asc(remembranceDates.date))
      .limit(1);
    return row ? { date: row.familyDate ?? row.date } : null;
  }

  private async personForEmail(personId: string): Promise<PersonForEmail> {
    const [row] = await this.db
      .select({
        id: persons.id,
        slug: persons.slug,
        fullName: persons.fullName,
        variants: media.variants,
        calendar: remembranceRules.calendar,
        ritesPlaceId: remembranceRules.ritesPlaceId,
        deathPlaceId: persons.deathPlaceId,
      })
      .from(persons)
      .leftJoin(media, eq(media.id, persons.portraitMediaId))
      .leftJoin(remembranceRules, eq(remembranceRules.personId, persons.id))
      .where(eq(persons.id, personId));
    if (!row) throw new NotFoundException('Memorial not found');
    const placeId = row.ritesPlaceId ?? row.deathPlaceId;
    const place = placeId ? await this.db.query.places.findFirst({ where: eq(places.id, placeId) }) : undefined;
    const thumb = row.variants?.['medium'];
    let photoUrl = thumb ? this.storage.publicUrl(thumb.key) : null;
    if (photoUrl?.startsWith('/')) photoUrl = new URL(photoUrl, this.env.APP_URL).href;
    return {
      id: row.id,
      slug: row.slug,
      fullName: row.fullName,
      photoUrl,
      calendar: row.calendar ?? 'tamil_solar',
      ritesPlace: place
        ? { latitude: place.location.y, longitude: place.location.x, timeZone: place.timeZone, name: `${place.name}, ${place.countryName}` }
        : null,
    };
  }
}
