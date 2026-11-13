import { addDays } from '@amara/thithi';
import { BadRequestException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuditService } from '../common/audit.service.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { archives, persons, users } from '../db/schema.js';
import { formatLongDate, renderEmail } from '../mail/templates.js';
import { MailService } from '../mail/mail.service.js';
import { MemorialsService } from '../memorials/memorials.service.js';
import { formatMoney, PaymentsService, type Order } from '../payments/payments.service.js';

const GB = 1024 ** 3;

/** One-time prices from the plan, still to be tested with families. */
export const ARCHIVE_PLANS = {
  heritage: {
    name: 'Heritage Archive',
    people: 1,
    quotaBytes: 10 * GB,
    prices: { USD: 14_900, INR: 499_900, GBP: 11_900, CAD: 19_900 } as Record<string, number>,
    features: [
      'Kept for 100 years: photos, life story, notices and tributes, up to 10 GB',
      'Thivasam and anniversary dates worked out for all 100 years',
      'A named successor, so the memorial passes down the family',
      'Download the whole memorial at any time, in an open format',
    ],
  },
  family: {
    name: 'Family Archive',
    people: 5,
    quotaBytes: 50 * GB,
    prices: { USD: 39_900, INR: 1_299_900, GBP: 31_900, CAD: 53_900 } as Record<string, number>,
    features: [
      'Everything in the Heritage Archive',
      'Up to 5 people in one family, 50 GB shared',
      'A shared family tree (coming later)',
    ],
  },
} as const;

export type ArchiveTier = keyof typeof ARCHIVE_PLANS;

@Injectable()
export class ArchiveService implements OnModuleInit {
  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
    private readonly payments: PaymentsService,
    private readonly memorials: MemorialsService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.payments.onPaid(['heritage_archive', 'family_archive'], (order) => this.open(order));
  }

  plans() {
    return Object.entries(ARCHIVE_PLANS).map(([tier, p]) => ({
      tier,
      name: p.name,
      people: p.people,
      storageGb: p.quotaBytes / GB,
      features: p.features,
      prices: Object.entries(p.prices).map(([currency, minor]) => ({ currency, amount: formatMoney(minor, currency), minor })),
    }));
  }

  /**
   * Starts checkout for an archive. The Heritage plan covers one memorial; the
   * Family plan covers up to five memorials that the buyer looks after.
   */
  async purchase(
    input: {
      personId: string;
      otherPersonIds?: string[];
      tier: ArchiveTier;
      currency: string;
      successorName?: string;
      successorEmail?: string;
    },
    user: SessionUser,
  ) {
    const plan = ARCHIVE_PLANS[input.tier];
    const ids = [...new Set([input.personId, ...(input.otherPersonIds ?? [])])];
    if (ids.length > plan.people) {
      throw new BadRequestException(`The ${plan.name} covers ${plan.people === 1 ? 'one memorial' : `up to ${plan.people} memorials`}`);
    }
    const people = [];
    for (const id of ids) {
      const person = await this.memorials.assertCanEdit(id, user);
      const existing = await this.db.query.archives.findFirst({ where: eq(archives.personId, person.id) });
      if (existing) throw new BadRequestException(`${person.fullName}'s memorial is already archived until ${existing.endsOn}`);
      people.push(person);
    }
    const amount = plan.prices[input.currency];
    if (amount === undefined) throw new BadRequestException(`The ${plan.name} cannot be paid in ${input.currency}`);
    const primary = people[0]!;
    return this.payments.checkout({
      user,
      product: input.tier === 'heritage' ? 'heritage_archive' : 'family_archive',
      description: `${plan.name} for ${people.map((p) => p.fullName).join(', ')}`,
      amountMinor: amount,
      currency: input.currency,
      personId: primary.id,
      metadata: {
        tier: input.tier,
        people: ids.join(','),
        ...(input.successorName ? { successorName: input.successorName } : {}),
        ...(input.successorEmail ? { successorEmail: input.successorEmail } : {}),
      },
      returnPath: `/archive?memorial=${primary.slug}`,
    });
  }

  private async open(order: Order): Promise<void> {
    const ids = order.metadata['people']?.split(',').filter(Boolean) ?? (order.personId ? [order.personId] : []);
    if (ids.length === 0) return;
    const tier = (order.metadata['tier'] as ArchiveTier | undefined) ?? (order.product === 'family_archive' ? 'family' : 'heritage');
    const startsOn = new Date().toISOString().slice(0, 10);
    const hundredYears = `${Number(startsOn.slice(0, 4)) + 100}${startsOn.slice(4)}`;
    const endsOn = hundredYears.endsWith('-02-29') ? addDays(hundredYears.replace('-02-29', '-02-28'), 0) : hundredYears;

    const opened: (typeof persons.$inferSelect)[] = [];
    for (const personId of ids) {
      const [archive] = await this.db
        .insert(archives)
        .values({
          personId,
          tier,
          orderId: order.id,
          startsOn,
          endsOn,
          quotaBytes: ARCHIVE_PLANS[tier].quotaBytes,
          custodianUserId: order.userId,
          successorName: order.metadata['successorName'] ?? null,
          successorEmail: order.metadata['successorEmail'] ?? null,
        })
        .onConflictDoNothing()
        .returning();
      if (!archive) continue;
      const [person] = await this.db.update(persons).set({ archiveTier: tier }).where(eq(persons.id, personId)).returning();
      await this.audit.record(order.userId, 'archive.open', 'memorial', personId, { tier, orderId: order.id });
      if (person) opened.push(person);
    }

    const custodian = await this.db.query.users.findFirst({ where: eq(users.id, order.userId) });
    if (opened.length === 0 || !custodian) return;
    const names = opened.map((p) => p.fullName).join(', ');
    const one = opened.length === 1 ? opened[0]! : null;
    const { html, text } = renderEmail({
      preheader: `${names}: archived until ${formatLongDate(endsOn)}`,
      heading: one ? `${one.fullName}'s memories are now archived for 100 years` : 'Your family’s memories are now archived for 100 years',
      paragraphs: [
        'Thank you for trusting Amara with your family’s memories. Everything on the memorial, and everything you add from now on, is kept in the 100-year archive.',
        'You are the custodian. You can name a successor so the archive passes down the family, and you can download a full copy at any time.',
      ],
      facts: [
        ['Plan', ARCHIVE_PLANS[tier].name],
        ...(one ? [] : ([['Memorials', names]] as [string, string][])),
        ['Archived from', formatLongDate(startsOn)],
        ['Kept until', formatLongDate(endsOn)],
        ['Custodian', custodian.displayName],
        ...(order.metadata['successorName'] ? ([['Successor', order.metadata['successorName']]] as [string, string][]) : []),
      ],
      buttons: opened.slice(0, 5).map((p) => ({ label: one ? 'Visit the memorial' : `Visit ${p.fullName}`, url: `${this.env.APP_URL}/m/${p.slug}` })),
      footer: 'Amara: where memories are archived.',
    });
    await this.mail.send({
      to: custodian.email,
      subject: one ? `${one.fullName}: archived for 100 years` : 'Your family’s memories: archived for 100 years',
      html,
      text,
      kind: 'archive.open',
    });
  }

  async status(personId: string) {
    const archive = await this.db.query.archives.findFirst({ where: eq(archives.personId, personId) });
    if (!archive) throw new NotFoundException('This memorial is not archived yet');
    return {
      tier: archive.tier,
      startsOn: archive.startsOn,
      endsOn: archive.endsOn,
      quotaGb: archive.quotaBytes / GB,
      successorName: archive.successorName,
    };
  }
}
