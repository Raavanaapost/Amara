import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module.js';
import { ArchiveModule } from './archive/archive.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CsrfGuard } from './auth/csrf.guard.js';
import { AuditModule } from './common/audit.service.js';
import { ConfigModule } from './config/config.module.js';
import { DbModule } from './db/db.module.js';
import { HealthController } from './health/health.controller.js';
import { MailModule } from './mail/mail.service.js';
import { MapModule } from './map/map.module.js';
import { MediaModule } from './media/media.module.js';
import { MemorialsModule } from './memorials/memorials.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PlacesModule } from './places/places.module.js';
import { PoojasModule } from './poojas/poojas.module.js';
import { RemembranceModule } from './remembrance/remembrance.module.js';
import { RemindersModule } from './reminders/reminders.module.js';
import { TributesModule } from './tributes/tributes.module.js';

@Module({
  imports: [
    ConfigModule,
    DbModule,
    AuditModule,
    MailModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    AuthModule,
    PlacesModule,
    MediaModule,
    RemembranceModule,
    TributesModule,
    MemorialsModule,
    MapModule,
    RemindersModule,
    PaymentsModule,
    PoojasModule,
    ArchiveModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: CsrfGuard }],
})
export class AppModule {}
