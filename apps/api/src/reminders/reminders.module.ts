import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { RemindersController } from './reminders.controller.js';
import { RemindersService } from './reminders.service.js';

@Module({
  imports: [MediaModule],
  controllers: [RemindersController],
  providers: [RemindersService],
})
export class RemindersModule {}
