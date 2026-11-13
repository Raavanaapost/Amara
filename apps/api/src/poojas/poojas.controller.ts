import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { civilDate, email, uuid } from '../common/schemas.js';
import { AdminGuard, CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { PoojasService, type BookingStatus } from './poojas.service.js';

const bookingSchema = z.object({
  personId: uuid,
  packageCode: z.string().max(40),
  templeChoice: z.enum(['listed', 'family_temple', 'any']),
  templeId: uuid.optional(),
  familyTempleName: z.string().trim().max(160).optional(),
  familyTempleTown: z.string().trim().max(160).optional(),
  requestedDate: civilDate,
  currency: z.enum(['USD', 'INR', 'GBP', 'CAD', 'EUR', 'AUD', 'LKR', 'SGD', 'MYR']),
  sankalpam: z.object({
    deceasedName: z.string().trim().min(2).max(160),
    gothram: z.string().trim().max(80).optional(),
    nakshatram: z.string().trim().max(40).optional(),
    performedBy: z.string().trim().max(160).optional(),
    familyMembers: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
    notes: z.string().trim().max(2000).optional(),
  }),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: email,
  contactPhone: z.string().trim().max(40).optional(),
});

const statusSchema = z.object({
  status: z.enum(['pending_payment', 'paid', 'confirmed', 'completed', 'cancelled', 'refunded']),
  adminNote: z.string().trim().max(2000).optional(),
});

@Controller()
export class PoojasController {
  constructor(private readonly poojas: PoojasService) {}

  @Get('poojas/packages')
  async packages() {
    return { packages: await this.poojas.packages() };
  }

  @Get('poojas/temples')
  async temples() {
    return { temples: await this.poojas.temples() };
  }

  @Post('poojas/bookings')
  @UseGuards(SignedInGuard)
  book(@Body({ schema: bookingSchema }) body: z.infer<typeof bookingSchema>, @CurrentUser() user: SessionUser) {
    return this.poojas.book(body, user);
  }

  @Get('poojas/bookings/mine')
  @UseGuards(SignedInGuard)
  async mine(@CurrentUser() user: SessionUser) {
    return { bookings: await this.poojas.mine(user) };
  }

  @Get('poojas/bookings/:reference')
  @UseGuards(SignedInGuard)
  get(@Param('reference') reference: string, @CurrentUser() user: SessionUser) {
    return this.poojas.byReference(reference.slice(0, 20), user);
  }

  @Get('admin/bookings')
  @UseGuards(AdminGuard)
  async all(@Query('status') status?: BookingStatus) {
    const valid = statusSchema.shape.status.safeParse(status);
    return { bookings: await this.poojas.all(valid.success ? valid.data : undefined) };
  }

  @Patch('admin/bookings/:id')
  @UseGuards(AdminGuard)
  setStatus(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: statusSchema }) body: z.infer<typeof statusSchema>,
    @CurrentUser() user: SessionUser,
  ) {
    return this.poojas.setStatus(id, body.status, body.adminNote, user);
  }

  @Post('admin/bookings/:id/proof')
  @UseGuards(AdminGuard)
  proof(
    @Param('id', { schema: uuid }) id: string,
    @Body({ schema: z.object({ mediaId: uuid }) }) body: { mediaId: string },
    @CurrentUser() user: SessionUser,
  ) {
    return this.poojas.addProof(id, body.mediaId, user);
  }
}
