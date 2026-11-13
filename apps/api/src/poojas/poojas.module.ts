import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { PoojasController } from './poojas.controller.js';
import { PoojasService } from './poojas.service.js';

@Module({
  imports: [MediaModule],
  controllers: [PoojasController],
  providers: [PoojasService],
})
export class PoojasModule {}
