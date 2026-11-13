import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module.js';
import { RemembranceController } from './remembrance.controller.js';
import { RemembranceService } from './remembrance.service.js';

@Module({
  imports: [PlacesModule],
  controllers: [RemembranceController],
  providers: [RemembranceService],
  exports: [RemembranceService],
})
export class RemembranceModule {}
