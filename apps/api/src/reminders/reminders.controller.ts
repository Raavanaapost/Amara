import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { email, uuid } from '../common/schemas.js';
import { AdminGuard, CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { RemindersService } from './reminders.service.js';

const subscribeSchema = z.object({
  email,
  name: z.string().trim().max(80).optional(),
  leadDays: z.array(z.number().int().min(0).max(60)).min(1).max(5).optional(),
  includeAncestorDays: z.boolean().optional(),
});
const tokenSchema = z.object({ token: z.string().min(10).max(100) });
const runSchema = z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });

@Controller()
@UseGuards(ThrottlerGuard)
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Post('memorials/:personId/reminders')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  subscribe(
    @Param('personId', { schema: uuid }) personId: string,
    @Body({ schema: subscribeSchema }) body: z.infer<typeof subscribeSchema>,
    @CurrentUser() user: SessionUser | undefined,
  ) {
    return this.reminders.subscribe(personId, body, user);
  }

  @Post('reminders/confirm')
  @HttpCode(200)
  confirm(@Body({ schema: tokenSchema }) body: z.infer<typeof tokenSchema>) {
    return this.reminders.confirm(body.token);
  }

  @Post('reminders/unsubscribe')
  @HttpCode(200)
  unsubscribe(@Body({ schema: tokenSchema }) body: z.infer<typeof tokenSchema>) {
    return this.reminders.unsubscribe(body.token);
  }

  /** Mail apps call this when the reader presses "Unsubscribe" (RFC 8058), without the CSRF header. */
  @Post('reminders/one-click-unsubscribe')
  @HttpCode(200)
  @SkipCsrf()
  async oneClick(@Query('token') token?: string) {
    const parsed = tokenSchema.safeParse({ token });
    if (!parsed.success) throw new BadRequestException('This link is not complete');
    await this.reminders.unsubscribe(parsed.data.token);
    return { ok: true };
  }

  @Get('reminders/mine')
  @UseGuards(SignedInGuard)
  async mine(@CurrentUser() user: SessionUser) {
    return { reminders: await this.reminders.listForUser(user) };
  }

  /** Staff: run today's reminders now (or for a given day, to preview). */
  @Post('admin/reminders/run')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  run(@Body({ schema: runSchema }) body: z.infer<typeof runSchema>) {
    return this.reminders.runDaily(body.today);
  }
}
