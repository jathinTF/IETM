import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { DataModulesService } from './data-modules.service';
import { CreateDataModuleDto, ReorderDto, UpdateDataModuleDto } from './dto/data-module.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('data-modules')
@ApiBearerAuth()
@Controller('data-modules')
export class DataModulesController {
  constructor(private readonly service: DataModulesService) {}

  @Get('by-dmc/:dmc')
  findByDmc(@Param('dmc') dmc: string, @CurrentUser() user?: AuthUser) {
    return this.service.findByDmc(dmc, user?.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    return this.service.findOne(id, user?.role);
  }

  @Get(':id/versions')
  getVersions(@Param('id') id: string) {
    return this.service.getVersions(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.AUTHOR)
  create(@Body() dto: CreateDataModuleDto) {
    return this.service.create(dto);
  }

  @Post('reorder')
  @Roles(Role.ADMIN, Role.AUTHOR)
  reorder(@Body() dto: ReorderDto) {
    return this.service.reorder(dto);
  }

  @Post(':id/duplicate')
  @Roles(Role.ADMIN, Role.AUTHOR)
  duplicate(@Param('id') id: string) {
    return this.service.duplicate(id);
  }

  @Post(':id/references')
  @Roles(Role.ADMIN, Role.AUTHOR)
  addRef(
    @Param('id') id: string,
    @Body() body: { toId: string; label?: string },
  ) {
    return this.service.addCrossReference(id, body.toId, body.label);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDataModuleDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.update(id, dto, userId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
