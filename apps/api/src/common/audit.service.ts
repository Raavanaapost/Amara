import { Global, Injectable, Module } from '@nestjs/common';
import { InjectDb, type Db } from '../db/db.module.js';
import { auditLog } from '../db/schema.js';

@Injectable()
export class AuditService {
  constructor(@InjectDb() private readonly db: Db) {}

  async record(
    actorUserId: string | null | undefined,
    action: string,
    targetType: string,
    targetId: string | null,
    detail?: Record<string, unknown>,
  ): Promise<void> {
    await this.db.insert(auditLog).values({ actorUserId: actorUserId ?? null, action, targetType, targetId, detail });
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
