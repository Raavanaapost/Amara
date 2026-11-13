import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { uuid } from '../common/schemas.js';
import { CurrentUser, SignedInGuard, type SessionUser } from '../common/session.js';
import { PlacesService } from './places.service.js';

const createPlaceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  region: z.string().trim().max(120).optional(),
  countryCode: z.string().regex(/^[A-Za-z]{2}$/),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  kind: z.enum(['city', 'town', 'village', 'locality']).optional(),
});

@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  async search(@Query('q') q = '') {
    return { places: await this.places.search(q.slice(0, 120)) };
  }

  @Get(':id')
  get(@Param('id', { schema: uuid }) id: string) {
    return this.places.get(id);
  }

  @Post()
  @UseGuards(SignedInGuard)
  create(@Body({ schema: createPlaceSchema }) body: z.infer<typeof createPlaceSchema>, @CurrentUser() user: SessionUser) {
    return this.places.create(body, user.id);
  }
}
