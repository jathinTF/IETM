import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PublicationsService } from './publications.service';
import { CreatePublicationDto, UpdatePublicationDto } from './dto/publication.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('publications')
@ApiBearerAuth()
@Controller('publications')
export class PublicationsController {
  constructor(private readonly service: PublicationsService) {}

  @Get()
  findAll(@Query('search') search?: string, @Query('status') status?: string, @CurrentUser() user?: AuthUser) {
    return this.service.findAll(search, status, user?.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    return this.service.findOne(id, user?.role);
  }

  @Get(':id/toc')
  getToc(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    return this.service.getToc(id, user?.role);
  }

  @Post()
  @Roles(Role.ADMIN, Role.AUTHOR)
  create(@Body() dto: CreatePublicationDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  @Post(':id/revise')
  @Roles(Role.ADMIN, Role.AUTHOR)
  revise(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.service.revise(id, userId);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  update(@Param('id') id: string, @Body() dto: UpdatePublicationDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
