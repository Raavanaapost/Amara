import {
  civilDateOf,
  computeDeathDetails,
  DEFAULT_RULE,
  ENGINE_VERSION,
  nakshatramName,
  PAKSHA_NAMES,
  remembranceDates as computeDates,
  tamilMonthName,
  thithiLabel,
  upcomingObservances,
  weekdayOf,
  zonedToUtc,
  type DeathDetails,
  type Place,
  type RemembranceDate,
  type RemembranceRule,
} from '@amara/thithi';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, gte } from 'drizzle-orm';
import { InjectDb, type Db } from '../db/db.module.js';
import { deathDetails, persons, remembranceDates, remembranceRules } from '../db/schema.js';
import { PlacesService, type PlaceView } from '../places/places.service.js';

const YEARS_AHEAD = 100;
/** Used for ancestor days when no place is known: Chennai. */
export const DEFAULT_RITES_PLACE: Place = { latitude: 13.0827, longitude: 80.2707, timeZone: 'Asia/Kolkata' };

export function enginePlace(place: Pick<PlaceView, 'latitude' | 'longitude' | 'timeZone'>): Place {
  return { latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone };
}

export interface DateView {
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

function describeDeath(details: DeathDetails | typeof deathDetails.$inferSelect) {
  const thithi = details.thithi;
  const paksha = thithi <= 15 ? 'shukla' : 'krishna';
  return {
    thithi,
    thithiName: thithiLabel(thithi),
    paksha,
    pakshaName: PAKSHA_NAMES[paksha],
    tamilMonth: details.tamilMonth,
    tamilMonthName: tamilMonthName(details.tamilMonth),
    tamilDay: details.tamilDay,
    nakshatram: details.nakshatram,
    nakshatramName: nakshatramName(details.nakshatram),
    thithiStart: details.thithiStart.toISOString(),
    thithiEnd: details.thithiEnd.toISOString(),
    nearThithiChange: details.nearThithiChange,
  };
}

function engineDateView(d: RemembranceDate): DateView {
  return {
    date: d.date,
    weekday: weekdayOf(d.date),
    anniversary: d.anniversary,
    kind: d.kind,
    tamilDate: d.tamilMonth !== undefined ? `${tamilMonthName(d.tamilMonth).en} ${d.tamilDay}` : null,
    notes: d.notes,
    needsConfirmation: d.needsConfirmation,
    familyDate: null,
    confirmed: false,
  };
}

function rowDateView(r: typeof remembranceDates.$inferSelect): DateView {
  const date = r.familyDate ?? r.date;
  return {
    date,
    weekday: weekdayOf(date),
    anniversary: r.anniversary,
    kind: r.kind,
    tamilDate: r.tamilMonth !== null ? `${tamilMonthName(r.tamilMonth).en} ${r.tamilDay}` : null,
    notes: r.notes,
    needsConfirmation: r.needsConfirmation && !r.confirmedAt,
    familyDate: r.familyDate,
    confirmed: Boolean(r.confirmedAt),
  };
}

@Injectable()
export class RemembranceService {
  constructor(
    @InjectDb() private readonly db: Db,
    private readonly places: PlacesService,
  ) {}

  async ruleFor(personId: string): Promise<typeof remembranceRules.$inferSelect> {
    const existing = await this.db.query.remembranceRules.findFirst({ where: eq(remembranceRules.personId, personId) });
    if (existing) return existing;
    const [created] = await this.db.insert(remembranceRules).values({ personId }).onConflictDoNothing().returning();
    return created ?? (await this.db.query.remembranceRules.findFirst({ where: eq(remembranceRules.personId, personId) }))!;
  }

  /**
   * Works out the thithi of death and stores 100 years of yearly dates.
   * Family confirmations are kept for any year whose date did not change.
   */
  async recompute(personId: string): Promise<void> {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, personId) });
    if (!person) throw new NotFoundException('Memorial not found');
    const rule = await this.ruleFor(personId);

    const exactDate = person.deathDatePrecision === 'day';
    const deathPlace = person.deathPlaceId ? await this.places.get(person.deathPlaceId) : null;
    const ritesPlace = rule.ritesPlaceId ? await this.places.get(rule.ritesPlaceId) : deathPlace;

    let details: DeathDetails | null = null;
    const rows: RemembranceDate[] = [];
    if (exactDate && deathPlace && ritesPlace) {
      const deathAt = zonedToUtc(person.deathDate, person.deathTime ?? '12:00', deathPlace.timeZone);
      details = computeDeathDetails(deathAt, enginePlace(deathPlace));
      const engineRule: RemembranceRule = { calendar: rule.calendar, thithiAt: rule.thithiAt, whenTwice: rule.whenTwice };
      if (rule.calendar === 'tamil_solar') {
        rows.push(...computeDates(details, enginePlace(ritesPlace), { years: YEARS_AHEAD, rule: engineRule }));
      }
      rows.push(
        ...computeDates(details, enginePlace(ritesPlace), {
          years: YEARS_AHEAD,
          rule: { ...engineRule, calendar: 'gregorian' },
        }),
      );
    }

    await this.db.transaction(async (tx) => {
      const previous = await tx.select().from(remembranceDates).where(eq(remembranceDates.personId, personId));
      const kept = new Map(
        previous
          .filter((p) => p.confirmedAt || p.familyDate)
          .map((p) => [`${p.kind}|${p.anniversary}|${p.date}`, p]),
      );
      await tx.delete(remembranceDates).where(eq(remembranceDates.personId, personId));
      await tx.delete(deathDetails).where(eq(deathDetails.personId, personId));
      if (!details) return;
      await tx.insert(deathDetails).values({
        personId,
        deathAt: details.deathAt,
        timeKnown: Boolean(person.deathTime),
        timeZone: deathPlace!.timeZone,
        thithi: details.thithi,
        paksha: details.paksha,
        tamilMonth: details.tamilMonth,
        tamilDay: details.tamilDay,
        nakshatram: details.nakshatram,
        thithiStart: details.thithiStart,
        thithiEnd: details.thithiEnd,
        nearThithiChange: details.nearThithiChange,
        engineVersion: ENGINE_VERSION,
      });
      if (rows.length === 0) return;
      await tx.insert(remembranceDates).values(
        rows.map((r) => {
          const prior = kept.get(`${r.kind}|${r.anniversary}|${r.date}`);
          return {
            personId,
            kind: r.kind,
            anniversary: r.anniversary,
            date: r.date,
            tamilMonth: r.tamilMonth ?? null,
            tamilDay: r.tamilDay ?? null,
            thithi: r.thithi ?? null,
            notes: r.notes,
            needsConfirmation: r.needsConfirmation,
            familyDate: prior?.familyDate ?? null,
            confirmedAt: prior?.confirmedAt ?? null,
            confirmedByUserId: prior?.confirmedByUserId ?? null,
          };
        }),
      );
    });
  }

  async view(personId: string) {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, personId) });
    if (!person) throw new NotFoundException('Memorial not found');
    const rule = await this.ruleFor(personId);
    const details = await this.db.query.deathDetails.findFirst({ where: eq(deathDetails.personId, personId) });
    const deathPlace = person.deathPlaceId ? await this.places.get(person.deathPlaceId) : null;
    const ritesPlace = rule.ritesPlaceId ? await this.places.get(rule.ritesPlaceId) : deathPlace;
    const place = ritesPlace ? enginePlace(ritesPlace) : DEFAULT_RITES_PLACE;
    const today = civilDateOf(new Date(), place.timeZone);

    const kind = rule.calendar === 'tamil_solar' ? 'thivasam' : 'death_anniversary';
    const upcoming = await this.db
      .select()
      .from(remembranceDates)
      .where(and(eq(remembranceDates.personId, personId), eq(remembranceDates.kind, kind), gte(remembranceDates.date, today)))
      .orderBy(asc(remembranceDates.date))
      .limit(10);
    const [anniversary] = await this.db
      .select()
      .from(remembranceDates)
      .where(
        and(
          eq(remembranceDates.personId, personId),
          eq(remembranceDates.kind, 'death_anniversary'),
          gte(remembranceDates.date, today),
        ),
      )
      .orderBy(asc(remembranceDates.date))
      .limit(1);

    return {
      available: Boolean(details),
      missing: details
        ? []
        : [
            ...(person.deathDatePrecision !== 'day' ? ['the full date of death'] : []),
            ...(!person.deathPlaceId ? ['the place of death'] : []),
          ],
      death: details
        ? { ...describeDeath(details), deathAt: details.deathAt.toISOString(), timeKnown: details.timeKnown }
        : null,
      rule: {
        calendar: rule.calendar,
        thithiAt: rule.thithiAt,
        whenTwice: rule.whenTwice,
        ritesPlace: ritesPlace ?? null,
        isDefault:
          rule.calendar === DEFAULT_RULE.calendar &&
          rule.thithiAt === DEFAULT_RULE.thithiAt &&
          rule.whenTwice === DEFAULT_RULE.whenTwice &&
          !rule.ritesPlaceId,
      },
      upcoming: upcoming.map(rowDateView),
      nextAnniversary: anniversary ? rowDateView(anniversary) : null,
      ancestorDays: upcomingObservances(today, place, 4),
    };
  }

  async updateRule(
    personId: string,
    input: { calendar: 'tamil_solar' | 'gregorian'; thithiAt: 'aparahna' | 'sunrise'; whenTwice: 'second' | 'first'; ritesPlaceId: string | null },
    userId: string,
  ): Promise<void> {
    if (input.ritesPlaceId) await this.places.get(input.ritesPlaceId);
    await this.ruleFor(personId);
    await this.db
      .update(remembranceRules)
      .set({ ...input, updatedByUserId: userId })
      .where(eq(remembranceRules.personId, personId));
    await this.recompute(personId);
  }

  async confirmDate(personId: string, anniversary: number, familyDate: string | null, userId: string): Promise<void> {
    const rule = await this.ruleFor(personId);
    const kind = rule.calendar === 'tamil_solar' ? 'thivasam' : 'death_anniversary';
    const updated = await this.db
      .update(remembranceDates)
      .set({ confirmedAt: new Date(), confirmedByUserId: userId, familyDate })
      .where(
        and(
          eq(remembranceDates.personId, personId),
          eq(remembranceDates.kind, kind),
          eq(remembranceDates.anniversary, anniversary),
        ),
      )
      .returning({ id: remembranceDates.id });
    if (updated.length === 0) throw new NotFoundException('That remembrance date was not found');
  }

  /** The free "find the thithi" tool: no account or memorial needed. */
  async calculate(input: { date: string; time?: string; placeId: string; ritesPlaceId?: string }) {
    const deathPlace = await this.places.get(input.placeId);
    const ritesPlace = input.ritesPlaceId ? await this.places.get(input.ritesPlaceId) : deathPlace;
    let deathAt: Date;
    try {
      deathAt = zonedToUtc(input.date, input.time ?? '12:00', deathPlace.timeZone);
    } catch {
      throw new BadRequestException('Please check the date and time');
    }
    if (deathAt.getTime() > Date.now() + 86_400_000) throw new BadRequestException('The date of death is in the future');
    if (deathAt.getUTCFullYear() < 1900) throw new BadRequestException('Dates before 1900 are not supported yet');
    const details = computeDeathDetails(deathAt, enginePlace(deathPlace));
    const place = enginePlace(ritesPlace);
    const today = civilDateOf(new Date(), place.timeZone);
    const next = computeDates(details, place, { years: 10, fromDay: today });
    const anniversaries = computeDates(details, place, {
      years: 1,
      fromDay: today,
      rule: { ...DEFAULT_RULE, calendar: 'gregorian' },
    });
    return {
      death: { ...describeDeath(details), deathAt: deathAt.toISOString(), timeKnown: Boolean(input.time) },
      deathPlace,
      ritesPlace,
      upcoming: next.map(engineDateView),
      nextAnniversary: anniversaries[0] ? engineDateView(anniversaries[0]) : null,
      ancestorDays: upcomingObservances(today, place, 4),
    };
  }

  async ancestorDays(placeId?: string) {
    const place = placeId ? enginePlace(await this.places.get(placeId)) : DEFAULT_RITES_PLACE;
    return upcomingObservances(civilDateOf(new Date(), place.timeZone), place, 4);
  }
}
