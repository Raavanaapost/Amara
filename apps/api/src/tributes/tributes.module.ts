import { Module } from '@nestjs/common';
import { TributesController } from './tributes.controller.js';
import { TributesService } from './tributes.service.js';

@Module({
  controllers: [TributesController],
  providers: [TributesService],
  exports: [TributesService],
})
export class TributesModule {}
