import { Module } from '@nestjs/common';
import { TributesModule } from '../tributes/tributes.module.js';
import { AdminController } from './admin.controller.js';

@Module({
  imports: [TributesModule],
  controllers: [AdminController],
})
export class AdminModule {}
