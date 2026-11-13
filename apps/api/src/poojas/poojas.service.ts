import { BadRequestException, ForbiddenException, Injectable, NotFoundException, type OnModuleInit } from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { AuditService } from '../common/audit.service.js';
import { bookingReference } from '../common/crypto.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { media, persons, places, poojaBookings, poojaPackages, temples } from '../db/schema.js';
import { formatLongDate, renderEmail } from '../mail/templates.js';
import { MailService } from '../mail/mail.service.js';
import { MediaService } from '../media/media.service.js';
import { formatMoney, PaymentsService, type Order } from '../payments/payments.service.js';

export type BookingStatus = (typeof poojaBookings.$inferSelect)['status'];

export interface BookingInput {
  personId: string;
  packageCode: string;
  templeChoice: 'listed' | 'family_temple' | 'any';
  templeId?: string;
  familyTempleName?: string;
  familyTempleTown?: string;
  requestedDate: string;
  currency: string;
  sankalpam: {
    deceasedName: string;
    gothram?: string;
    nakshatram?: string;
    performedBy?: string;
    familyMembers?: string[];
    notes?: string;
  };
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
}

const STATUS_TEXT: Record<BookingStatus, string> = {
  pending_payment: 'Waiting for payment',
  paid: 'Paid: we are arranging it with the temple',
  confirmed: 'Confirmed by the temple',
  completed: 'Done: proof sent',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

@Injectable()
export class PoojasService implements OnModuleInit {
  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
    private readonly mediaService: MediaService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.payments.onPaid(['pooja_booking'], (order) => this.fulfil(order));
  }

  async packages() {
    return this.db.select().from(poojaPackages).where(eq(poojaPackages.active, true)).orderBy(asc(poojaPackages.sortOrder));
  }

  async temples() {
    const rows = await this.db
      .select({ temple: temples, placeName: places.name, countryName: places.countryName })
      .from(temples)
      .leftJoin(places, eq(places.id, temples.placeId))
      .where(eq(temples.active, true))
      .orderBy(asc(places.countryName), asc(temples.name));
    return rows.map(({ temple, placeName, countryName }) => ({
      id: temple.id,
      name: temple.name,
      deity: temple.deity,
      description: temple.description,
      partnerStatus: temple.partnerStatus,
      town: placeName ? `${placeName}, ${countryName}` : null,
      latitude: temple.location?.y ?? null,
      longitude: temple.location?.x ?? null,
    }));
  }

  async book(input: BookingInput, user: SessionUser): Promise<{ reference: string; checkoutUrl: string }> {
    const person = await this.db.query.persons.findFirst({ where: eq(persons.id, input.personId) });
    if (!person || person.status !== 'published') throw new NotFoundException('Memorial not found');
    const pkg = await this.db.query.poojaPackages.findFirst({
      where: and(eq(poojaPackages.code, input.packageCode), eq(poojaPackages.active, true)),
    });
    if (!pkg) throw new NotFoundException('That pooja is not available');
    const amount = pkg.prices[input.currency];
    if (amount === undefined) throw new BadRequestException(`This pooja cannot be paid in ${input.currency}`);
    if (input.templeChoice === 'listed') {
      if (!input.templeId) throw new BadRequestException('Please choose a temple');
      const temple = await this.db.query.temples.findFirst({ where: and(eq(temples.id, input.templeId), eq(temples.active, true)) });
      if (!temple) throw new NotFoundException('Temple not found');
    }
    if (input.templeChoice === 'family_temple' && !input.familyTempleName) {
      throw new BadRequestException('Please tell us the name of your family temple');
    }
    const today = new Date().toISOString().slice(0, 10);
    if (input.requestedDate < today) throw new BadRequestException('Please choose a date in the future');

    const [booking] = await this.db
      .insert(poojaBookings)
      .values({
        reference: bookingReference(),
        personId: person.id,
        userId: user.id,
        packageId: pkg.id,
        templeChoice: input.templeChoice,
        templeId: input.templeChoice === 'listed' ? input.templeId! : null,
        familyTempleName: input.templeChoice === 'family_temple' ? input.familyTempleName! : null,
        familyTempleTown: input.templeChoice === 'family_temple' ? (input.familyTempleTown ?? null) : null,
        requestedDate: input.requestedDate,
        sankalpam: input.sankalpam,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone ?? null,
        amountMinor: amount,
        currency: input.currency,
      })
      .returning();
    const { orderId, checkoutUrl } = await this.payments.checkout({
      user,
      product: 'pooja_booking',
      description: `${pkg.name} for ${person.fullName} on ${formatLongDate(input.requestedDate)}`,
      amountMinor: amount,
      currency: input.currency,
      personId: person.id,
      bookingId: booking!.id,
      returnPath: `/pooja/book?memorial=${person.slug}`,
    });
    await this.db.update(poojaBookings).set({ orderId }).where(eq(poojaBookings.id, booking!.id));
    return { reference: booking!.reference, checkoutUrl };
  }

  private async fulfil(order: Order): Promise<void> {
    if (!order.bookingId) return;
    const [booking] = await this.db
      .update(poojaBookings)
      .set({ status: 'paid' })
      .where(and(eq(poojaBookings.id, order.bookingId), eq(poojaBookings.status, 'pending_payment')))
      .returning();
    if (!booking) return;
    await this.notify(booking.id, 'paid');
  }

  async mine(user: SessionUser) {
    const rows = await this.db
      .select({ id: poojaBookings.id })
      .from(poojaBookings)
      .where(eq(poojaBookings.userId, user.id))
      .orderBy(desc(poojaBookings.createdAt))
      .limit(100);
    return Promise.all(rows.map((r) => this.view(r.id)));
  }

  async byReference(reference: string, user: SessionUser) {
    const row = await this.db.query.poojaBookings.findFirst({ where: eq(poojaBookings.reference, reference) });
    if (!row) throw new NotFoundException('Booking not found');
    if (row.userId !== user.id && user.role !== 'admin') throw new ForbiddenException();
    return this.view(row.id);
  }

  async all(status?: BookingStatus) {
    const rows = await this.db
      .select({ id: poojaBookings.id })
      .from(poojaBookings)
      .where(status ? eq(poojaBookings.status, status) : sql`true`)
      .orderBy(asc(poojaBookings.requestedDate))
      .limit(500);
    return Promise.all(rows.map((r) => this.view(r.id)));
  }

  async setStatus(id: string, status: BookingStatus, adminNote: string | undefined, user: SessionUser) {
    const [row] = await this.db
      .update(poojaBookings)
      .set({ status, ...(adminNote !== undefined ? { adminNote } : {}) })
      .where(eq(poojaBookings.id, id))
      .returning();
    if (!row) throw new NotFoundException('Booking not found');
    await this.audit.record(user.id, `booking.${status}`, 'booking', id);
    if (status === 'confirmed' || status === 'completed' || status === 'cancelled') await this.notify(id, status);
    return this.view(id);
  }

  /** Staff attach a photo already uploaded to the memorial as proof the pooja was done. */
  async addProof(id: string, mediaId: string, user: SessionUser) {
    const booking = await this.db.query.poojaBookings.findFirst({ where: eq(poojaBookings.id, id) });
    if (!booking) throw new NotFoundException('Booking not found');
    const photo = await this.db.query.media.findFirst({ where: and(eq(media.id, mediaId), eq(media.personId, booking.personId)) });
    if (!photo) throw new NotFoundException('Photo not found for this memorial');
    await this.db.update(media).set({ status: 'hidden' }).where(eq(media.id, mediaId));
    await this.db
      .update(poojaBookings)
      .set({ proofMediaIds: [...new Set([...booking.proofMediaIds, mediaId])] })
      .where(eq(poojaBookings.id, id));
    await this.audit.record(user.id, 'booking.proof', 'booking', id, { mediaId });
    return this.view(id);
  }

  async view(id: string) {
    const [row] = await this.db
      .select({ b: poojaBookings, pkg: poojaPackages, temple: temples, person: { id: persons.id, slug: persons.slug, fullName: persons.fullName } })
      .from(poojaBookings)
      .innerJoin(poojaPackages, eq(poojaPackages.id, poojaBookings.packageId))
      .innerJoin(persons, eq(persons.id, poojaBookings.personId))
      .leftJoin(temples, eq(temples.id, poojaBookings.templeId))
      .where(eq(poojaBookings.id, id));
    if (!row) throw new NotFoundException('Booking not found');
    const { b, pkg, temple, person } = row;
    const proofRows = b.proofMediaIds.length
      ? await this.db.select().from(media).where(inArray(media.id, b.proofMediaIds))
      : [];
    return {
      id: b.id,
      reference: b.reference,
      status: b.status,
      statusText: STATUS_TEXT[b.status],
      memorial: person,
      package: { code: pkg.code, name: pkg.name, proof: pkg.proof },
      temple:
        b.templeChoice === 'listed'
          ? temple?.name ?? 'Temple'
          : b.templeChoice === 'family_temple'
            ? [b.familyTempleName, b.familyTempleTown].filter(Boolean).join(', ')
            : 'Any temple (Amara chooses)',
      templeChoice: b.templeChoice,
      requestedDate: b.requestedDate,
      sankalpam: b.sankalpam,
      contactName: b.contactName,
      contactEmail: b.contactEmail,
      contactPhone: b.contactPhone,
      amount: formatMoney(b.amountMinor, b.currency),
      adminNote: b.adminNote,
      proof: proofRows.map((m) => this.mediaService.toView(m)),
      createdAt: b.createdAt.toISOString(),
    };
  }

  private async notify(bookingId: string, status: 'paid' | 'confirmed' | 'completed' | 'cancelled'): Promise<void> {
    const v = await this.view(bookingId);
    const headings = {
      paid: `Thank you. We are arranging ${v.package.name} for ${v.memorial.fullName}`,
      confirmed: `The temple has confirmed ${v.package.name} for ${v.memorial.fullName}`,
      completed: `${v.package.name} for ${v.memorial.fullName} has been done`,
      cancelled: `Your booking for ${v.memorial.fullName} was cancelled`,
    };
    const lines = {
      paid: 'We have received your payment. Our team will send the sankalpam details to the priest and confirm the date with the temple. You will hear from us again when it is confirmed.',
      confirmed: 'The priest will perform the pooja with the sankalpam you gave us. After the pooja we will send you photos or a short video.',
      completed: 'The pooja has been performed. You can see the photos on your booking page. May their soul rest in peace.',
      cancelled: 'If you did not expect this, please reply to this email and we will help.',
    };
    const { html, text } = renderEmail({
      preheader: headings[status],
      heading: headings[status],
      paragraphs: [lines[status]],
      facts: [
        ['Booking', v.reference],
        ['Pooja', v.package.name],
        ['Temple', v.temple],
        ['Date', formatLongDate(v.requestedDate)],
        ['Paid', v.amount],
      ],
      buttons: [{ label: 'See your booking', url: `${this.env.APP_URL}/pooja/bookings/${v.reference}` }],
      footer: 'Questions? Reply to this email. Amara arranges poojas with temples on behalf of families.',
    });
    await this.mail.send({ to: v.contactEmail, subject: headings[status], html, text, kind: `booking.${status}` });
  }
}
