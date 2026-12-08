import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private prisma: PrismaService) {}

  @Get('stats')
  async stats(@CurrentUser() user?: AuthUser) {
    const viewer = user?.role === 'VIEWER';
    const publishedModule = viewer ? { status: 'PUBLISHED' as const, publication: { status: 'PUBLISHED' as const } } : {};
    const publishedPublication = viewer ? { status: 'PUBLISHED' as const } : {};
    const [publications, dataModules, parts, faults, media, byType, byStatus, recent] =
      await Promise.all([
        this.prisma.publication.count({ where: publishedPublication }),
        this.prisma.dataModule.count({ where: publishedModule }),
        this.prisma.part.count(),
        this.prisma.fault.count(),
        this.prisma.mediaAsset.count(),
        this.prisma.dataModule.groupBy({ by: ['type'], _count: true, where: publishedModule }),
        this.prisma.publication.groupBy({ by: ['status'], _count: true, where: publishedPublication }),
        this.prisma.dataModule.findMany({
          where: publishedModule,
          take: 6,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            dmc: true,
            title: true,
            type: true,
            updatedAt: true,
            publication: { select: { id: true, code: true } },
          },
        }),
      ]);

    return {
      counts: { publications, dataModules, parts, faults, media },
      modulesByType: byType.map((t) => ({ type: t.type, count: t._count })),
      publicationsByStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
      recent,
    };
  }

  @Get('audit')
  @Roles(Role.ADMIN)
  audit(@Query('q') q?: string, @Query('action') action?: string) {
    const term = q?.trim();
    return this.prisma.auditLog.findMany({
      where: {
        ...(action ? { action } : {}),
        ...(term
          ? {
              OR: [
                { entity: { contains: term, mode: 'insensitive' } },
                { action: { contains: term, mode: 'insensitive' } },
                { entityId: { contains: term, mode: 'insensitive' } },
                { user: { fullName: { contains: term, mode: 'insensitive' } } },
                { user: { email: { contains: term, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { fullName: true, email: true } } },
    });
  }
}
