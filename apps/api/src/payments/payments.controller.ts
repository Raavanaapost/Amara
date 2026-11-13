import { Controller, Get, Headers, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type AppRequest, type SessionUser } from '../common/session.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get('orders/:id')
  @UseGuards(SignedInGuard)
  order(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    return this.payments.orderSummary(id, user);
  }

  @Post('orders/:id/demo-complete')
  @HttpCode(200)
  @UseGuards(SignedInGuard)
  async demoComplete(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.payments.completeDemo(id, user);
    return this.payments.orderSummary(id, user);
  }

  @Post('stripe/webhook')
  @HttpCode(200)
  @SkipCsrf()
  async stripeWebhook(@Req() req: AppRequest, @Headers('stripe-signature') signature?: string) {
    await this.payments.handleStripeWebhook(req.rawBody, signature);
    return { received: true };
  }
}
