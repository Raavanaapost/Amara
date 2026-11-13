import { Controller, Get, Param } from '@nestjs/common';
import { uuid } from '../common/schemas.js';
import { MemorialsService } from '../memorials/memorials.service.js';
import { PlacesService } from '../places/places.service.js';
import { MapService } from './map.service.js';

@Controller('map')
export class MapController {
  constructor(
    private readonly map: MapService,
    private readonly places: PlacesService,
    private readonly memorials: MemorialsService,
  ) {}

  @Get('summary')
  summary() {
    return this.map.summary();
  }

  @Get('places/:id')
  async place(@Param('id', { schema: uuid }) id: string) {
    const [place, memorials] = await Promise.all([this.places.get(id), this.memorials.inPlace(id)]);
    return { place, memorials };
  }
}
