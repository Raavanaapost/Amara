import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, inArray, lt, or, sql, type SQL } from 'drizzle-orm';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuditService } from '../common/audit.service.js';
import { decryptField, encryptField } from '../common/crypto.js';
import { normalizeText, phoneticKey, searchFields, slugify } from '../common/names.js';
import { fromStoredDate, toStoredDate } from '../common/schemas.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import {
  archives,
  causeOfDeath,
  lifeEvents,
  media,
  notices,
  persons,
  places,
  remembranceRules,
} from '../db/schema.js';
import { MediaService } from '../media/media.service.js';
import { StorageService } from '../media/storage.service.js';
import { PlacesService, type PlaceView } from '../places/places.service.js';
import { RemembranceService } from '../remembrance/remembrance.service.js';
import { TributesService } from '../tributes/tributes.service.js';
import { nakshatramName } from '@amara/thithi';
import {
  CAUSE_LABELS,
  type CauseOfDeathInput,
  type CreateMemorialInput,
  type LifeEventInput,
  type NoticeInput,
  type UpdateMemorialInput,
} from './memorial.schemas.js';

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
}

type PersonRow = typeof persons.$inferSelect;

function yearOf(date: string | null): number | null {
  return date ? Number(date.slice(0, 4)) : null;
}

function ageAtDeath(p: PersonRow): number | null {
  if (!p.birthDate || p.birthDatePrecision === 'year' || p.deathDatePrecision === 'year') {
    return p.birthDate ? Number(p.deathDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4)) : null;
  }
  const [by, bm, bd] = p.birthDate.split('-').map(Number) as [number, number, number];
  const [dy, dm, dd] = p.deathDate.split('-').map(Number) as [number, number, number];
  let age = dy - by;
  if (dm < bm || (dm === bm && dd < bd)) age -= 1;
  return age;
}

@Injectable()
export class MemorialsService {
  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
    private readonly placesService: PlacesService,
    private readonly mediaService: MediaService,
    private readonly storage: StorageService,
    private readonly remembrance: RemembranceService,
    private readonly tributes: TributesService,
    private readonly audit: AuditService,
  ) {}

  // ---------------------------------------------------------------------------
  // Create and update

  async create(input: CreateMemorialInput, user: SessionUser): Promise<{ id: string; slug: string }> {
    const birth = input.birthDate ? toStoredDate(input.birthDate) : null;
    const death = toStoredDate(input.deathDate);
    await this.assertPlacesExist([input.birthPlaceId, input.deathPlaceId, input.restingPlaceId, input.nativePlaceId, input.ritesPlaceId]);
    const slug = await this.uniqueSlug(input.fullName, death.date.slice(0, 4));

    const created = await this.db.transaction(async (tx) => {
      const [person] = await tx
        .insert(persons)
        .values({
          slug,
          fullName: input.fullName,
          nameTamil: input.nameTamil ?? null,
          nickname: input.nickname ?? null,
          maidenName: input.maidenName ?? null,
          gender: input.gender,
          birthDate: birth?.date ?? null,
          birthDatePrecision: birth?.precision ?? 'day',
          deathDate: death.date,
          deathDatePrecision: death.precision,
          deathTime: death.precision === 'day' ? (input.deathTime ?? null) : null,
          birthPlaceId: input.birthPlaceId ?? null,
          deathPlaceId: input.deathPlaceId ?? null,
          restingPlaceId: input.restingPlaceId ?? null,
          restingPlaceNote: input.restingPlaceNote ?? null,
          nativePlaceId: input.nativePlaceId ?? null,
          kulaDeivam: input.kulaDeivam ?? null,
          gothram: input.gothram ?? null,
          nakshatram: input.nakshatram ?? null,
          bio: input.bio ?? null,
          visibility: input.visibility,
          status: 'published',
          ownerUserId: user.id,
          publishedAt: new Date(),
          ...searchFields([input.fullName, input.nickname, input.maidenName, input.nameTamil]),
        })
        .returning({ id: persons.id, slug: persons.slug });
      const personId = person!.id;
      await tx.insert(remembranceRules).values({ personId, ritesPlaceId: input.ritesPlaceId ?? null, updatedByUserId: user.id });
      if (input.obituary) {
        await tx.insert(notices).values({
          personId,
          kind: 'obituary',
          title: `In loving memory of ${input.fullName}`,
          body: input.obituary,
          createdByUserId: user.id,
        });
      }
      if (input.causeOfDeath) await this.writeCause(tx, personId, input.causeOfDeath, user.id);
      return person!;
    });

    await this.remembrance.recompute(created.id);
    await this.audit.record(user.id, 'memorial.create', 'memorial', created.id, { slug: created.slug });
    return created;
  }

  async update(personId: string, input: UpdateMemorialInput, user: SessionUser): Promise<{ id: string; slug: string }> {
    const current = await this.assertCanEdit(personId, user);
    await this.assertPlacesExist([input.birthPlaceId, input.deathPlaceId, input.restingPlaceId, input.nativePlaceId]);
    const patch: Partial<typeof persons.$inferInsert> = {};
    const copy = [
      'fullName',
      'nameTamil',
      'nickname',
      'maidenName',
      'gender',
      'deathTime',
      'birthPlaceId',
      'deathPlaceId',
      'restingPlaceId',
      'restingPlaceNote',
      'nativePlaceId',
      'kulaDeivam',
      'gothram',
      'nakshatram',
      'bio',
      'visibility',
    ] as const;
    for (const key of copy) {
      if (input[key] !== undefined) (patch as Record<string, unknown>)[key] = input[key];
    }
    if (input.birthDate !== undefined) {
      const birth = input.birthDate ? toStoredDate(input.birthDate) : null;
      patch.birthDate = birth?.date ?? null;
      patch.birthDatePrecision = birth?.precision ?? 'day';
    }
    if (input.deathDate !== undefined) {
      const death = toStoredDate(input.deathDate);
      patch.deathDate = death.date;
      patch.deathDatePrecision = death.precision;
      if (death.precision !== 'day') patch.deathTime = null;
    }
    const names = {
      fullName: patch.fullName ?? current.fullName,
      nickname: patch.nickname !== undefined ? patch.nickname : current.nickname,
      maidenName: patch.maidenName !== undefined ? patch.maidenName : current.maidenName,
      nameTamil: patch.nameTamil !== undefined ? patch.nameTamil : current.nameTamil,
    };
    Object.assign(patch, searchFields([names.fullName, names.nickname, names.maidenName, names.nameTamil]));
    await this.db.update(persons).set(patch).where(eq(persons.id, personId));

    const affectsThithi = ['deathDate', 'deathTime', 'deathPlaceId'].some(
      (k) => input[k as keyof UpdateMemorialInput] !== undefined,
    );
    if (affectsThithi) await this.remembrance.recompute(personId);
    await this.audit.record(user.id, 'memorial.update', 'memorial', personId, { fields: Object.keys(input) });
    return { id: personId, slug: current.slug };
  }

  async setCauseOfDeath(personId: string, input: CauseOfDeathInput | null, user: SessionUser): Promise<void> {
    await this.assertCanEdit(personId, user);
    await this.db.transaction(async (tx) => {
      await tx.delete(causeOfDeath).where(eq(causeOfDeath.personId, personId));
      if (input) await this.writeCause(tx, personId, input, user.id);
    });
    await this.audit.record(user.id, input ? 'cause.set' : 'cause.clear', 'memorial', personId);
  }

  private async writeCause(tx: Pick<Db, 'insert'>, personId: string, input: CauseOfDeathInput, userId: string) {
    await tx.insert(causeOfDeath).values({
      personId,
      category: input.category,
      detailEncrypted: input.detail ? encryptField(input.detail, this.env.ENCRYPTION_KEY) : null,
      visibility: input.visibility,
      consentedByUserId: userId,
    });
  }

  // ---------------------------------------------------------------------------
  // Reading

  async getBySlug(slug: string, viewer: SessionUser | undefined) {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.slug, slug) });
    if (!person || person.status === 'removed') throw new NotFoundException('Memorial not found');
    const canEdit = Boolean(viewer && (viewer.id === person.ownerUserId || viewer.role === 'admin'));
    if (person.status !== 'published' && !canEdit) throw new NotFoundException('Memorial not found');

    const [events, noticeRows, cause, archive, photos, tributeList, counts, remembrance] = await Promise.all([
      this.db.select().from(lifeEvents).where(eq(lifeEvents.personId, person.id)).orderBy(asc(lifeEvents.sortOrder), asc(lifeEvents.year)),
      this.db
        .select()
        .from(notices)
        .where(and(eq(notices.personId, person.id), eq(notices.status, 'published')))
        .orderBy(desc(notices.publishedAt)),
      this.db.query.causeOfDeath.findFirst({ where: eq(causeOfDeath.personId, person.id) }),
      this.db.query.archives.findFirst({ where: eq(archives.personId, person.id) }),
      this.mediaService.listPhotos(person.id),
      this.tributes.listPublished(person.id),
      this.tributes.counts(person.id),
      this.remembrance.view(person.id),
    ]);
    const placeMap = await this.placesService.getMany([
      person.birthPlaceId,
      person.deathPlaceId,
      person.restingPlaceId,
      person.nativePlaceId,
      ...events.map((e) => e.placeId),
    ]);
    const place = (id: string | null) => (id ? (placeMap.get(id) ?? null) : null);
    const portrait = person.portraitMediaId ? (photos.find((p) => p.id === person.portraitMediaId) ?? null) : null;

    const showCause = cause && (cause.visibility === 'public' || canEdit);
    return {
      id: person.id,
      slug: person.slug,
      fullName: person.fullName,
      nameTamil: person.nameTamil,
      nickname: person.nickname,
      maidenName: person.maidenName,
      gender: person.gender,
      birthDate: fromStoredDate(person.birthDate, person.birthDatePrecision),
      deathDate: fromStoredDate(person.deathDate, person.deathDatePrecision),
      deathTime: canEdit ? person.deathTime : null,
      birthYear: yearOf(person.birthDate),
      deathYear: yearOf(person.deathDate)!,
      age: ageAtDeath(person),
      birthPlace: place(person.birthPlaceId),
      deathPlace: place(person.deathPlaceId),
      restingPlace: place(person.restingPlaceId),
      restingPlaceNote: person.restingPlaceNote,
      nativePlace: place(person.nativePlaceId),
      kulaDeivam: person.kulaDeivam,
      gothram: person.gothram,
      nakshatram: person.nakshatram ? { index: person.nakshatram, ...nakshatramName(person.nakshatram) } : null,
      bio: person.bio,
      portrait,
      photos,
      notices: noticeRows.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body,
        eventAt: n.eventAt?.toISOString() ?? null,
        venue: n.venue,
        address: n.address,
        livestreamUrl: n.livestreamUrl,
        publishedAt: n.publishedAt.toISOString(),
      })),
      lifeEvents: events.map((e) => ({
        id: e.id,
        kind: e.kind,
        title: e.title,
        year: e.year,
        story: e.story,
        sortOrder: e.sortOrder,
        place: place(e.placeId),
      })),
      journey: this.journey(person, events, place),
      tributes: { items: tributeList, counts },
      remembrance,
      archive: archive ? { tier: archive.tier, startsOn: archive.startsOn, endsOn: archive.endsOn } : null,
      causeOfDeath: showCause
        ? {
            category: cause.category,
            label: CAUSE_LABELS[cause.category],
            visibility: cause.visibility,
            detail: canEdit && cause.detailEncrypted ? decryptField(cause.detailEncrypted, this.env.ENCRYPTION_KEY) : null,
          }
        : null,
      visibility: person.visibility,
      status: person.status,
      isSample: person.isSample,
      viewer: { signedIn: Boolean(viewer), canEdit, isOwner: viewer?.id === person.ownerUserId },
      createdAt: person.createdAt.toISOString(),
      updatedAt: person.updatedAt.toISOString(),
    };
  }

  /** Birthplace, the places they lived, where they died and where they rest, in order. */
  private journey(
    person: PersonRow,
    events: (typeof lifeEvents.$inferSelect)[],
    place: (id: string | null) => PlaceView | null,
  ) {
    const stops: { kind: string; title: string; year: number | null; place: PlaceView; story: string | null }[] = [];
    const birthPlace = place(person.birthPlaceId);
    if (birthPlace) stops.push({ kind: 'born', title: `Born in ${birthPlace.name}`, year: yearOf(person.birthDate), place: birthPlace, story: null });
    for (const e of events) {
      const p = place(e.placeId);
      if (p) stops.push({ kind: e.kind, title: e.title, year: e.year, place: p, story: e.story });
    }
    const deathPlace = place(person.deathPlaceId);
    if (deathPlace) stops.push({ kind: 'died', title: `Passed away in ${deathPlace.name}`, year: yearOf(person.deathDate), place: deathPlace, story: null });
    const restingPlace = place(person.restingPlaceId);
    if (restingPlace && restingPlace.id !== deathPlace?.id) {
      stops.push({ kind: 'rested', title: `Laid to rest in ${restingPlace.name}`, year: yearOf(person.deathDate), place: restingPlace, story: person.restingPlaceNote });
    }
    return stops;
  }

  private cardSelect() {
    return this.db
      .select({
        id: persons.id,
        slug: persons.slug,
        fullName: persons.fullName,
        nameTamil: persons.nameTamil,
        birthDate: persons.birthDate,
        deathDate: persons.deathDate,
        publishedAt: persons.publishedAt,
        isSample: persons.isSample,
        placeId: places.id,
        placeName: places.name,
        countryName: places.countryName,
        variants: media.variants,
      })
      .from(persons)
      .leftJoin(places, eq(places.id, persons.deathPlaceId))
      .leftJoin(media, and(eq(media.id, persons.portraitMediaId), eq(media.status, 'published')));
  }

  private toCard(r: Awaited<ReturnType<ReturnType<MemorialsService['cardSelect']>['execute']>>[number]): MemorialCard {
    const thumb = r.variants?.['medium'] ?? r.variants?.['thumb'];
    return {
      id: r.id,
      slug: r.slug,
      fullName: r.fullName,
      nameTamil: r.nameTamil,
      birthYear: yearOf(r.birthDate),
      deathYear: yearOf(r.deathDate)!,
      deathDate: r.deathDate,
      deathPlace: r.placeId ? { id: r.placeId, name: r.placeName!, countryName: r.countryName! } : null,
      portraitUrl: thumb ? this.storage.publicUrl(thumb.key) : null,
      publishedAt: r.publishedAt?.toISOString() ?? null,
      isSample: r.isSample,
    };
  }

  private publicFilter(): SQL {
    return and(eq(persons.status, 'published'), eq(persons.visibility, 'public'))!;
  }

  async recent(limit = 12, before?: string): Promise<MemorialCard[]> {
    const where = before ? and(this.publicFilter(), lt(persons.publishedAt, new Date(before))) : this.publicFilter();
    const rows = await this.cardSelect().where(where).orderBy(desc(persons.publishedAt)).limit(limit);
    return rows.map((r) => this.toCard(r));
  }

  async inPlace(placeId: string, limit = 50): Promise<MemorialCard[]> {
    const rows = await this.cardSelect()
      .where(and(this.publicFilter(), or(eq(persons.deathPlaceId, placeId), eq(persons.restingPlaceId, placeId))))
      .orderBy(desc(persons.deathDate))
      .limit(limit);
    return rows.map((r) => this.toCard(r));
  }

  /** The memorials a person looks after, with how long each is archived for. */
  async mine(userId: string): Promise<(MemorialCard & { archivedUntil: string | null })[]> {
    const rows = await this.cardSelect()
      .where(and(eq(persons.ownerUserId, userId), sql`${persons.status} <> 'removed'`))
      .orderBy(desc(persons.createdAt));
    const cards = rows.map((r) => this.toCard(r));
    const kept = cards.length
      ? await this.db
          .select({ personId: archives.personId, endsOn: archives.endsOn })
          .from(archives)
          .where(inArray(archives.personId, cards.map((c) => c.id)))
      : [];
    const until = new Map(kept.map((a) => [a.personId, a.endsOn]));
    return cards.map((c) => ({ ...c, archivedUntil: until.get(c.id) ?? null }));
  }

  /** Name search that tolerates typos and Tamil spelling variants. */
  async search(query: string, limit = 30): Promise<MemorialCard[]> {
    const text = normalizeText(query);
    const key = phoneticKey(query);
    if (text.length < 2) return [];
    const rows = await this.cardSelect()
      .where(
        and(
          this.publicFilter(),
          sql`(${persons.searchText} LIKE ${'%' + text + '%'} OR ${text} <% ${persons.searchText} OR ${key} <% ${persons.searchKey})`,
        ),
      )
      .orderBy(
        sql`greatest(word_similarity(${text}, ${persons.searchText}), word_similarity(${key}, ${persons.searchKey})) DESC`,
        desc(persons.deathDate),
      )
      .limit(limit);
    return rows.map((r) => this.toCard(r));
  }

  /** Public memorials for the sitemap; sample memorials are left out so search engines never index them. */
  async allSlugs(): Promise<{ slug: string; updatedAt: string }[]> {
    const rows = await this.db
      .select({ slug: persons.slug, updatedAt: persons.updatedAt })
      .from(persons)
      .where(and(this.publicFilter(), eq(persons.isSample, false)))
      .orderBy(desc(persons.updatedAt))
      .limit(50_000);
    return rows.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt.toISOString() }));
  }

  // ---------------------------------------------------------------------------
  // Life events and notices

  async addLifeEvent(personId: string, input: LifeEventInput, user: SessionUser) {
    await this.assertCanEdit(personId, user);
    await this.assertPlacesExist([input.placeId]);
    const [row] = await this.db
      .insert(lifeEvents)
      .values({
        personId,
        kind: input.kind,
        title: input.title,
        placeId: input.placeId ?? null,
        year: input.year ?? null,
        story: input.story ?? null,
        sortOrder: input.sortOrder ?? (input.year ?? 0),
      })
      .returning();
    return row!;
  }

  async updateLifeEvent(eventId: string, input: Partial<LifeEventInput>, user: SessionUser) {
    const event = await this.db.query.lifeEvents.findFirst({ where: eq(lifeEvents.id, eventId) });
    if (!event) throw new NotFoundException('Life event not found');
    await this.assertCanEdit(event.personId, user);
    await this.assertPlacesExist([input.placeId]);
    const [row] = await this.db.update(lifeEvents).set(input).where(eq(lifeEvents.id, eventId)).returning();
    return row!;
  }

  async removeLifeEvent(eventId: string, user: SessionUser): Promise<void> {
    const event = await this.db.query.lifeEvents.findFirst({ where: eq(lifeEvents.id, eventId) });
    if (!event) throw new NotFoundException('Life event not found');
    await this.assertCanEdit(event.personId, user);
    await this.db.delete(lifeEvents).where(eq(lifeEvents.id, eventId));
  }

  async addNotice(personId: string, input: NoticeInput, user: SessionUser) {
    await this.assertCanEdit(personId, user);
    const [row] = await this.db
      .insert(notices)
      .values({
        personId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        eventAt: input.eventAt ? new Date(input.eventAt) : null,
        venue: input.venue ?? null,
        address: input.address ?? null,
        livestreamUrl: input.livestreamUrl ?? null,
        createdByUserId: user.id,
      })
      .returning();
    return row!;
  }

  async removeNotice(noticeId: string, user: SessionUser): Promise<void> {
    const notice = await this.db.query.notices.findFirst({ where: eq(notices.id, noticeId) });
    if (!notice) throw new NotFoundException('Notice not found');
    await this.assertCanEdit(notice.personId, user);
    await this.db.update(notices).set({ status: 'removed' }).where(eq(notices.id, noticeId));
  }

  /** Everything about a memorial in plain JSON, so the family can keep their own copy. */
  async exportArchive(personId: string, user: SessionUser) {
    const person = await this.assertCanEdit(personId, user);
    const view = await this.getBySlug(person.slug, user);
    const allMedia = await this.db.select().from(media).where(and(eq(media.personId, personId), inArray(media.status, ['published', 'hidden'])));
    return {
      format: 'amara-memorial-export',
      version: 1,
      exportedAt: new Date().toISOString(),
      memorial: view,
      files: allMedia.map((m) => ({
        id: m.id,
        caption: m.caption,
        contentType: m.contentType,
        bytes: m.bytes,
        sha256: m.sha256,
        sizes: Object.fromEntries(Object.entries(m.variants ?? {}).map(([k, v]) => [k, this.storage.publicUrl(v.key)])),
      })),
    };
  }

  async assertCanEdit(personId: string, user: SessionUser): Promise<PersonRow> {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, personId) });
    if (!person || person.status === 'removed') throw new NotFoundException('Memorial not found');
    if (person.ownerUserId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('Only the family who manages this memorial can change it');
    }
    return person;
  }

  private async assertPlacesExist(ids: (string | null | undefined)[]): Promise<void> {
    const wanted = ids.filter((v): v is string => Boolean(v));
    if (wanted.length === 0) return;
    const found = await this.placesService.getMany(wanted);
    for (const id of wanted) if (!found.has(id)) throw new NotFoundException('One of the places was not found');
  }

  private async uniqueSlug(name: string, year: string): Promise<string> {
    const base = `${slugify(name)}-${year}`;
    for (let n = 1; n < 50; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`;
      const taken = await this.db.query.persons.findFirst({ where: eq(persons.slug, candidate), columns: { id: true } });
      if (!taken) return candidate;
    }
    return `${base}-${Date.now().toString(36)}`;
  }
}
