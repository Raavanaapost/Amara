import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import { email, uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { TributesService } from './tributes.service.js';

const tributeSchema = z
  .object({
    kind: z.enum(['message', 'lamp', 'flower']),
    authorName: z.string().trim().min(2).max(80),
    relationship: z.string().trim().max(120).optional(),
    body: z.string().trim().max(4000).optional(),
    authorEmail: email.optional(),
  })
  .refine((t) => t.kind !== 'message' || (t.body?.length ?? 0) >= 2, {
    message: 'Please write a few words',
    path: ['body'],
  });

const reportSchema = z.object({
  targetType: z.enum(['memorial', 'tribute', 'photo']),
  targetId: uuid,
  reason: z.string().trim().min(5).max(2000),
  email: email.optional(),
});

@Controller()
@UseGuards(ThrottlerGuard)
export class TributesController {
  constructor(private readonly tributes: TributesService) {}

  @Get('memorials/:personId/tributes')
  async list(@Param('personId', { schema: uuid }) personId: string) {
    return { tributes: await this.tributes.listPublished(personId, 200) };
  }

  @Post('memorials/:personId/tributes')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  create(
    @Param('personId', { schema: uuid }) personId: string,
    @Body({ schema: tributeSchema }) body: z.infer<typeof tributeSchema>,
    @CurrentUser() user: SessionUser | undefined,
  ) {
    return this.tributes.create(personId, body, user);
  }

  @Post('tributes/:id/approve')
  @HttpCode(200)
  @UseGuards(SignedInGuard)
  approve(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    return this.tributes.moderate(id, 'approve', user);
  }

  @Post('tributes/:id/hide')
  @HttpCode(200)
  @UseGuards(SignedInGuard)
  hide(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    return this.tributes.moderate(id, 'hide', user);
  }

  @Post('reports')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async report(@Body({ schema: reportSchema }) body: z.infer<typeof reportSchema>, @CurrentUser() user: SessionUser | undefined) {
    await this.tributes.report(body, user);
    return { ok: true };
  }
}
