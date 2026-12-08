import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { IpcService } from './ipc.service';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('ipc')
@ApiBearerAuth()
@Controller('ipc')
export class IpcController {
  constructor(private readonly service: IpcService) {}

  @Get('parts')
  listParts(@Query('search') search?: string) {
    return this.service.listParts(search);
  }

  @Get('parts/:id')
  getPart(@Param('id') id: string) {
    return this.service.getPart(id);
  }

  @Post('parts')
  @Roles(Role.ADMIN, Role.AUTHOR)
  createPart(@Body() body: any) {
    return this.service.createPart(body);
  }

  @Patch('parts/:id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  updatePart(@Param('id') id: string, @Body() body: any) {
    return this.service.updatePart(id, body);
  }

  @Get('figures/:id')
  getFigure(@Param('id') id: string) {
    return this.service.getFigure(id);
  }

  @Post('figures')
  @Roles(Role.ADMIN, Role.AUTHOR)
  createFigure(@Body() body: any) {
    return this.service.createFigure(body);
  }

  @Post('items')
  @Roles(Role.ADMIN, Role.AUTHOR)
  addItem(@Body() body: any) {
    return this.service.addItem(body);
  }

  @Delete('items/:id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  removeItem(@Param('id') id: string) {
    return this.service.removeItem(id);
  }
}
