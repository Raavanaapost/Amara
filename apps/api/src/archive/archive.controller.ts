import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { email, uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { ArchiveService } from './archive.service.js';

const purchaseSchema = z.object({
  personId: uuid,
  otherPersonIds: z.array(uuid).max(4).optional(),
  tier: z.enum(['heritage', 'family']),
  currency: z.enum(['USD', 'INR', 'GBP', 'CAD']),
  successorName: z.string().trim().max(120).optional(),
  successorEmail: email.optional(),
});

@Controller('archive')
export class ArchiveController {
  constructor(private readonly archive: ArchiveService) {}

  @Get('plans')
  plans() {
    return { plans: this.archive.plans() };
  }

  @Post('purchase')
  @UseGuards(SignedInGuard)
  purchase(@Body({ schema: purchaseSchema }) body: z.infer<typeof purchaseSchema>, @CurrentUser() user: SessionUser) {
    return this.archive.purchase(body, user);
  }

  @Get('memorials/:personId')
  status(@Param('personId', { schema: uuid }) personId: string) {
    return this.archive.status(personId);
  }
}
