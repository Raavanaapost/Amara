import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { AuditService } from '../common/audit.service.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { persons, reports, tributes } from '../db/schema.js';

export interface TributeView {
  id: string;
  kind: 'message' | 'lamp' | 'flower';
  authorName: string;
  relationship: string | null;
  body: string;
  language: string;
  status: string;
  createdAt: string;
}

const LINK = /(https?:\/\/|www\.)/i;

function toView(t: typeof tributes.$inferSelect): TributeView {
  return {
    id: t.id,
    kind: t.kind,
    authorName: t.authorName,
    relationship: t.relationship,
    body: t.body,
    language: t.language,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
  };
}

@Injectable()
export class TributesService {
  constructor(
    @InjectDb() private readonly db: Db,
    private readonly audit: AuditService,
  ) {}

  async listPublished(personId: string, limit = 50): Promise<TributeView[]> {
    const rows = await this.db
      .select()
      .from(tributes)
      .where(and(eq(tributes.personId, personId), eq(tributes.status, 'published')))
      .orderBy(desc(tributes.createdAt))
      .limit(limit);
    return rows.map(toView);
  }

  async counts(personId: string): Promise<{ lamp: number; flower: number; message: number; pending: number }> {
    const rows = await this.db
      .select({ kind: tributes.kind, status: tributes.status, n: count() })
      .from(tributes)
      .where(eq(tributes.personId, personId))
      .groupBy(tributes.kind, tributes.status);
    const result = { lamp: 0, flower: 0, message: 0, pending: 0 };
    for (const r of rows) {
      if (r.status === 'published') result[r.kind] += r.n;
      if (r.status === 'pending') result.pending += r.n;
    }
    return result;
  }

  /**
   * Signed-in visitors publish straight away; anonymous messages and anything
   * with a link wait for the family to approve. A lamp or flower with no
   * words is always shown.
   */
  async create(
    personId: string,
    input: { kind: 'message' | 'lamp' | 'flower'; authorName: string; relationship?: string; body?: string; authorEmail?: string; language?: string },
    user: SessionUser | undefined,
  ): Promise<TributeView> {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, personId), columns: { id: true, status: true } });
    if (!person || person.status !== 'published') throw new NotFoundException('Memorial not found');
    const body = input.body?.trim() ?? '';
    const needsReview = (body.length > 0 && !user) || LINK.test(body);
    const [row] = await this.db
      .insert(tributes)
      .values({
        personId,
        authorUserId: user?.id ?? null,
        authorName: input.authorName.trim(),
        authorEmail: input.authorEmail ?? user?.email ?? null,
        relationship: input.relationship?.trim() || null,
        kind: input.kind,
        body,
        language: input.language ?? (/[஀-௿]/.test(body) ? 'ta' : 'en'),
        status: needsReview ? 'pending' : 'published',
      })
      .returning();
    return toView(row!);
  }

  async listPending(personIds: string[]): Promise<(TributeView & { personId: string })[]> {
    if (personIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(tributes)
      .where(and(inArray(tributes.personId, personIds), eq(tributes.status, 'pending')))
      .orderBy(desc(tributes.createdAt))
      .limit(200);
    return rows.map((r) => ({ ...toView(r), personId: r.personId }));
  }

  async moderate(tributeId: string, action: 'approve' | 'hide', user: SessionUser): Promise<TributeView> {
    const row = await this.db.query.tributes.findFirst({ where: eq(tributes.id, tributeId) });
    if (!row) throw new NotFoundException('Tribute not found');
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, row.personId), columns: { ownerUserId: true } });
    if (person?.ownerUserId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('Only the family who manages this memorial can do this');
    }
    const status = action === 'approve' ? 'published' : 'hidden';
    const [updated] = await this.db.update(tributes).set({ status }).where(eq(tributes.id, tributeId)).returning();
    await this.audit.record(user.id, `tribute.${action}`, 'tribute', tributeId, { personId: row.personId });
    return toView(updated!);
  }

  async report(
    input: { targetType: 'memorial' | 'tribute' | 'photo'; targetId: string; reason: string; email?: string },
    user: SessionUser | undefined,
  ): Promise<void> {
    let personId: string | null = null;
    if (input.targetType === 'memorial') personId = input.targetId;
    if (input.targetType === 'tribute') {
      const t = await this.db.query.tributes.findFirst({ where: eq(tributes.id, input.targetId), columns: { personId: true } });
      personId = t?.personId ?? null;
    }
    await this.db.insert(reports).values({
      targetType: input.targetType,
      targetId: input.targetId,
      personId,
      reporterUserId: user?.id ?? null,
      reporterEmail: input.email ?? user?.email ?? null,
      reason: input.reason,
    });
  }

  async lampCountSince(personId: string, since: Date): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(tributes)
      .where(and(eq(tributes.personId, personId), eq(tributes.kind, 'lamp'), sql`${tributes.createdAt} >= ${since}`));
    return row?.n ?? 0;
  }
}
