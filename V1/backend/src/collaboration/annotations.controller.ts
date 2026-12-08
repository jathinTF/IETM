import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('annotations')
@ApiBearerAuth()
@Controller('annotations')
export class AnnotationsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@Query('dataModuleId') dataModuleId: string) {
    return this.prisma.annotation.findMany({
      where: { dataModuleId },
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  create(
    @CurrentUser('id') userId: string,
    @Body() body: { dataModuleId: string; text: string; blockId?: string; color?: string },
  ) {
    return this.prisma.annotation.create({
      data: {
        userId,
        dataModuleId: body.dataModuleId,
        text: body.text,
        blockId: body.blockId,
        color: body.color,
      },
      include: { user: { select: { id: true, fullName: true } } },
    });
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: { text?: string; resolved?: boolean; color?: string }) {
    return this.prisma.annotation.update({ where: { id }, data: body });
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.annotation.delete({ where: { id } });
  }
}
