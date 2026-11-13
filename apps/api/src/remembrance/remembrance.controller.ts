import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { civilDate, clockTime, uuid } from '../common/schemas.js';
import { RemembranceService } from './remembrance.service.js';

const calculateSchema = z.object({
  date: civilDate,
  time: clockTime.optional(),
  placeId: uuid,
  ritesPlaceId: uuid.optional(),
});

@Controller('remembrance')
export class RemembranceController {
  constructor(private readonly remembrance: RemembranceService) {}

  /** Free tool: the thithi of a death and the next ten yearly dates. */
  @Get('calculate')
  calculate(@Query({ schema: calculateSchema }) query: z.infer<typeof calculateSchema>) {
    return this.remembrance.calculate(query);
  }

  @Get('ancestor-days')
  async ancestorDays(@Query('placeId') placeId?: string) {
    const id = placeId && uuid.safeParse(placeId).success ? placeId : undefined;
    return { days: await this.remembrance.ancestorDays(id) };
  }
}
