import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { civilDate, uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { RemembranceService } from '../remembrance/remembrance.service.js';
import { TributesService } from '../tributes/tributes.service.js';
import {
  causeOfDeathSchema,
  createMemorialSchema,
  lifeEventSchema,
  noticeSchema,
  ruleSchema,
  updateMemorialSchema,
  type CreateMemorialInput,
  type UpdateMemorialInput,
} from './memorial.schemas.js';
import { MemorialsService } from './memorials.service.js';

const confirmSchema = z.object({ familyDate: civilDate.nullable().optional() });

@Controller()
export class MemorialsController {
  constructor(
    private readonly memorials: MemorialsService,
    private readonly remembrance: RemembranceService,
    private readonly tributes: TributesService,
  ) {}

  @Post('memorials')
  @UseGuards(SignedInGuard)
  create(@Body({ schema: createMemorialSchema }) body: CreateMemorialInput, @CurrentUser() user: SessionUser) {
    return this.memorials.create(body, user);
  }

  @Get('memorials')
  async recent(@Query('before') before?: string, @Query('limit') limit?: string) {
    const n = Math.min(Math.max(Number(limit) || 12, 1), 48);
    return { memorials: await this.memorials.recent(n, before && !Number.isNaN(Date.parse(before)) ? before : undefined) };
  }

  @Get('memorials/search')
  async search(@Query('q') q = '') {
    return { memorials: await this.memorials.search(q.slice(0, 120)) };
  }

  @Get('memorials/mine')
  @UseGuards(SignedInGuard)
  async mine(@CurrentUser() user: SessionUser) {
    return { memorials: await this.memorials.mine(user.id) };
  }

  @Get('memorials/slugs')
  async slugs() {
    return { memorials: await this.memorials.allSlugs() };
  }

  @Get('memorials/:slug')
  get(@Param('slug') slug: string, @CurrentUser() user: SessionUser | undefined) {
    return this.memorials.getBySlug(slug.slice(0, 120), user);
  }

  @Patch('memorials/:id')
  @UseGuards(SignedInGuard)
  update(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: updateMemorialSchema }) body: UpdateMemorialInput,
    @CurrentUser() user: SessionUser,
  ) {
    return this.memorials.update(id, body, user);
  }

  @Get('memorials/:id/manage')
  @UseGuards(SignedInGuard)
  async manage(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.memorials.assertCanEdit(id, user);
    return { pendingTributes: await this.tributes.listPending([id]) };
  }

  @Put('memorials/:id/cause-of-death')
  @HttpCode(204)
  @UseGuards(SignedInGuard)
  async setCause(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: causeOfDeathSchema }) body: z.infer<typeof causeOfDeathSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    await this.memorials.setCauseOfDeath(id, body, user);
  }

  @Delete('memorials/:id/cause-of-death')
  @HttpCode(204)
  @UseGuards(SignedInGuard)
  async clearCause(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.memorials.setCauseOfDeath(id, null, user);
  }

  @Post('memorials/:id/life-events')
  @UseGuards(SignedInGuard)
  addEvent(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: lifeEventSchema }) body: z.infer<typeof lifeEventSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.memorials.addLifeEvent(id, body, user);
  }

  @Patch('life-events/:id')
  @UseGuards(SignedInGuard)
  updateEvent(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: lifeEventSchema.partial() }) body: Partial<z.infer<typeof lifeEventSchema>>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.memorials.updateLifeEvent(id, body, user);
  }

  @Delete('life-events/:id')
  @HttpCode(204)
  @UseGuards(SignedInGuard)
  async removeEvent(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.memorials.removeLifeEvent(id, user);
  }

  @Post('memorials/:id/notices')
  @UseGuards(SignedInGuard)
  addNotice(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: noticeSchema }) body: z.infer<typeof noticeSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.memorials.addNotice(id, body, user);
  }

  @Delete('notices/:id')
  @HttpCode(204)
  @UseGuards(SignedInGuard)
  async removeNotice(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    await this.memorials.removeNotice(id, user);
  }

  @Put('memorials/:id/remembrance-rule')
  @UseGuards(SignedInGuard)
  async setRule(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: ruleSchema }) body: z.infer<typeof ruleSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    await this.memorials.assertCanEdit(id, user);
    await this.remembrance.updateRule(id, body, user.id);
    return this.remembrance.view(id);
  }

  @Post('memorials/:id/remembrance-dates/:anniversary/confirm')
  @HttpCode(200)
  @UseGuards(SignedInGuard)
  async confirm(
    @Param('id', { schema: uuid }) id: string,
    @Param('anniversary', { schema: z.coerce.number().int().min(1).max(200) }) anniversary: number,
    @Body({ schema: confirmSchema }) body: z.infer<typeof confirmSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    await this.memorials.assertCanEdit(id, user);
    await this.remembrance.confirmDate(id, anniversary, body.familyDate ?? null, user.id);
    return this.remembrance.view(id);
  }

  @Get('memorials/:id/export')
  @UseGuards(SignedInGuard)
  export(@Param('id', { schema: uuid }) id: string, @CurrentUser() user: SessionUser) {
    return this.memorials.exportArchive(id, user);
  }
}
