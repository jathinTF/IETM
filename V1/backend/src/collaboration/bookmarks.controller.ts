import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('bookmarks')
@ApiBearerAuth()
@Controller('bookmarks')
export class BookmarksController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.prisma.bookmark.findMany({
      where: { userId },
      include: {
        dataModule: {
          select: { id: true, dmc: true, title: true, type: true, publicationId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body() body: { dataModuleId: string; label?: string },
  ) {
    return this.prisma.bookmark.upsert({
      where: { userId_dataModuleId: { userId, dataModuleId: body.dataModuleId } },
      update: { label: body.label },
      create: { userId, dataModuleId: body.dataModuleId, label: body.label },
    });
  }

  @Delete(':dataModuleId')
  remove(@CurrentUser('id') userId: string, @Param('dataModuleId') dataModuleId: string) {
    return this.prisma.bookmark.deleteMany({ where: { userId, dataModuleId } });
  }
}
