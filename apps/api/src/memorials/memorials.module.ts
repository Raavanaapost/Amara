import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { PlacesModule } from '../places/places.module.js';
import { RemembranceModule } from '../remembrance/remembrance.module.js';
import { TributesModule } from '../tributes/tributes.module.js';
import { MemorialsController } from './memorials.controller.js';
import { MemorialsService } from './memorials.service.js';

@Module({
  imports: [PlacesModule, MediaModule, RemembranceModule, TributesModule],
  controllers: [MemorialsController],
  providers: [MemorialsService],
  exports: [MemorialsService],
})
export class MemorialsModule {}
