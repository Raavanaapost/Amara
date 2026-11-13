import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import Stripe from 'stripe';
import { InjectEnv } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import type { SessionUser } from '../common/session.js';
import { InjectDb, type Db } from '../db/db.module.js';
import { orders, persons, poojaBookings } from '../db/schema.js';

export type Order = typeof orders.$inferSelect;
export type OrderProduct = Order['product'];
type Fulfiller = (order: Order) => Promise<void>;

export function formatMoney(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amountMinor / 100);
}

/**
 * One-time payments. Stripe Checkout in production (cards abroad; Razorpay
 * for India can be added as a second provider). In development the "demo"
 * provider lets you walk through the flow without a card.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly stripe?: Stripe;
  private readonly fulfillers = new Map<OrderProduct, Fulfiller>();

  constructor(
    @InjectDb() private readonly db: Db,
    @InjectEnv() private readonly env: Env,
  ) {
    if (env.PAYMENTS_PROVIDER === 'stripe' && env.STRIPE_SECRET_KEY) {
      this.stripe = new Stripe(env.STRIPE_SECRET_KEY);
    }
  }

  /** Lets a feature run its own step once an order is paid (booking confirmed, archive opened). */
  onPaid(products: OrderProduct[], fulfiller: Fulfiller): void {
    for (const p of products) this.fulfillers.set(p, fulfiller);
  }

  async checkout(input: {
    user: SessionUser;
    product: OrderProduct;
    description: string;
    amountMinor: number;
    currency: string;
    personId?: string;
    bookingId?: string;
    metadata?: Record<string, string>;
    returnPath: string;
  }): Promise<{ orderId: string; checkoutUrl: string }> {
    const provider = this.stripe ? 'stripe' : 'demo';
    const [order] = await this.db
      .insert(orders)
      .values({
        userId: input.user.id,
        product: input.product,
        description: input.description,
        personId: input.personId ?? null,
        bookingId: input.bookingId ?? null,
        amountMinor: input.amountMinor,
        currency: input.currency,
        provider,
        metadata: input.metadata ?? {},
      })
      .returning();
    if (!this.stripe) {
      return { orderId: order!.id, checkoutUrl: `${this.env.BASE_PATH}/checkout/demo?order=${order!.id}` };
    }
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: input.user.email,
      client_reference_id: order!.id,
      metadata: { orderId: order!.id },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: input.currency.toLowerCase(),
            unit_amount: input.amountMinor,
            product_data: { name: input.description },
          },
        },
      ],
      success_url: `${this.env.APP_URL}/checkout/complete?order=${order!.id}`,
      cancel_url: `${this.env.APP_URL}${input.returnPath}`,
    });
    await this.db.update(orders).set({ providerSessionId: session.id }).where(eq(orders.id, order!.id));
    return { orderId: order!.id, checkoutUrl: session.url! };
  }

  async completeDemo(orderId: string, user: SessionUser): Promise<Order> {
    const order = await this.ownOrder(orderId, user);
    if (order.provider !== 'demo') throw new BadRequestException('This order is paid through Stripe');
    await this.markPaid(order.id, `demo_${order.id}`);
    return this.ownOrder(orderId, user);
  }

  async handleStripeWebhook(rawBody: Buffer | undefined, signature: string | undefined): Promise<void> {
    if (!this.stripe || !this.env.STRIPE_WEBHOOK_SECRET) throw new NotFoundException();
    if (!rawBody || !signature) throw new BadRequestException('Missing signature');
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, this.env.STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new BadRequestException('Invalid signature');
    }
    if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
      const session = event.data.object;
      const orderId = session.metadata?.['orderId'];
      if (orderId && session.payment_status === 'paid') {
        const paymentId = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? session.id);
        await this.markPaid(orderId, paymentId);
      }
    }
    if (event.type === 'checkout.session.expired') {
      const orderId = event.data.object.metadata?.['orderId'];
      if (orderId) {
        await this.db.update(orders).set({ status: 'cancelled' }).where(and(eq(orders.id, orderId), eq(orders.status, 'pending')));
      }
    }
  }

  /** Idempotent: only the first call for a pending order fulfils it. */
  async markPaid(orderId: string, providerPaymentId: string): Promise<void> {
    const [order] = await this.db
      .update(orders)
      .set({ status: 'paid', paidAt: new Date(), providerPaymentId })
      .where(and(eq(orders.id, orderId), eq(orders.status, 'pending')))
      .returning();
    if (!order) return;
    const fulfil = this.fulfillers.get(order.product);
    if (!fulfil) {
      this.logger.error(`No fulfilment registered for ${order.product}`);
      return;
    }
    await fulfil(order);
  }

  async orderSummary(orderId: string, user: SessionUser) {
    const order = await this.ownOrder(orderId, user);
    const person = order.personId
      ? await this.db.query.persons.findFirst({ where: eq(persons.id, order.personId), columns: { slug: true, fullName: true } })
      : undefined;
    const booking = order.bookingId
      ? await this.db.query.poojaBookings.findFirst({ where: eq(poojaBookings.id, order.bookingId), columns: { reference: true } })
      : undefined;
    return {
      id: order.id,
      status: order.status,
      product: order.product,
      provider: order.provider,
      description: order.description,
      amount: formatMoney(order.amountMinor, order.currency),
      memorial: person ?? null,
      bookingReference: booking?.reference ?? null,
    };
  }

  private async ownOrder(orderId: string, user: SessionUser): Promise<Order> {
    const order = await this.db.query.orders.findFirst({ where: eq(orders.id, orderId) });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== user.id && user.role !== 'admin') throw new ForbiddenException();
    return order;
  }
}
