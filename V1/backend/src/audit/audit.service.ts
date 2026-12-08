import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  async record(entry: AuditEntry) {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: entry.userId || null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId || null,
          metadata: entry.metadata,
          ipAddress: entry.ipAddress || null,
        },
      });
    } catch (error) {
      this.logger.warn(`Audit entry was not saved: ${(error as Error).message}`);
    }
  }
}
