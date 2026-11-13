import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { uuid } from '../common/schemas.js';
import { AdminGuard, CurrentUser, type SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { orders, persons, poojaBookings, reminderSubscriptions, reports, tributes, users } from '../db/schema.js';
import { MailService } from '../mail/mail.service.js';
import { TributesService } from '../tributes/tributes.service.js';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    @InjectDb() private readonly db: Db,
    private readonly mail: MailService,
    private readonly tributes: TributesService,
  ) {}

  @Get('overview')
  async overview() {
    const one = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
    return {
      memorials: await one(this.db.select({ n: count() }).from(persons)),
      users: await one(this.db.select({ n: count() }).from(users)),
      pendingTributes: await one(this.db.select({ n: count() }).from(tributes).where(eq(tributes.status, 'pending'))),
      openReports: await one(this.db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'))),
      bookingsToArrange: await one(this.db.select({ n: count() }).from(poojaBookings).where(sql`${poojaBookings.status} in ('paid','confirmed')`)),
      reminderSubscribers: await one(this.db.select({ n: count() }).from(reminderSubscriptions).where(sql`${reminderSubscriptions.confirmedAt} is not null and ${reminderSubscriptions.unsubscribedAt} is null`)),
      paidOrders: await one(this.db.select({ n: count() }).from(orders).where(eq(orders.status, 'paid'))),
    };
  }

  @Get('tributes/pending')
  async pendingTributes() {
    const ids = await this.db.select({ id: persons.id }).from(persons);
    return { tributes: await this.tributes.listPending(ids.map((r) => r.id)) };
  }

  @Get('reports')
  async reports() {
    const rows = await this.db
      .select({ report: reports, slug: persons.slug, fullName: persons.fullName })
      .from(reports)
      .leftJoin(persons, eq(persons.id, reports.personId))
      .orderBy(desc(reports.createdAt))
      .limit(200);
    return {
      reports: rows.map(({ report, slug, fullName }) => ({
        id: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        status: report.status,
        reporterEmail: report.reporterEmail,
        memorial: slug ? { slug, fullName } : null,
        createdAt: report.createdAt.toISOString(),
      })),
    };
  }

  @Patch('reports/:id')
  async resolveReport(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: z.object({ status: z.enum(['resolved', 'dismissed']) }) }) body: { status: 'resolved' | 'dismissed' },
    @CurrentUser() user: SessionUser,
  ) {
    await this.db
      .update(reports)
      .set({ status: body.status, resolvedAt: new Date(), resolvedByUserId: user.id })
      .where(eq(reports.id, id));
    return { ok: true };
  }

  @Get('outbox')
  async outbox() {
    const rows = await this.mail.recent(100);
    return { emails: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) };
  }

  @Get('orders')
  async orders() {
    const rows = await this.db.select().from(orders).orderBy(desc(orders.createdAt)).limit(200);
    return { orders: rows.map((o) => ({ ...o, createdAt: o.createdAt.toISOString(), paidAt: o.paidAt?.toISOString() ?? null })) };
  }
}
