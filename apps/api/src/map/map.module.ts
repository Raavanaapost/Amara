import { Module } from '@nestjs/common';
import { MemorialsModule } from '../memorials/memorials.module.js';
import { PlacesModule } from '../places/places.module.js';
import { MapController } from './map.controller.js';
import { MapService } from './map.service.js';

@Module({
  imports: [PlacesModule, MemorialsModule],
  controllers: [MapController],
  providers: [MapService],
})
export class MapModule {}
