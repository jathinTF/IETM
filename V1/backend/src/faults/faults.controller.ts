import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { FaultsService } from './faults.service';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('faults')
@ApiBearerAuth()
@Controller('faults')
export class FaultsController {
  constructor(private readonly service: FaultsService) {}

  @Get(':id')
  getFault(@Param('id') id: string) {
    return this.service.getFault(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.AUTHOR)
  createFault(@Body() body: any) {
    return this.service.createFault(body);
  }

  @Post('steps')
  @Roles(Role.ADMIN, Role.AUTHOR)
  addStep(@Body() body: any) {
    return this.service.addStep(body);
  }

  @Post(':id/start/:stepId')
  @Roles(Role.ADMIN, Role.AUTHOR)
  setStart(@Param('id') id: string, @Param('stepId') stepId: string) {
    return this.service.setStart(id, stepId);
  }

  @Post('transitions')
  @Roles(Role.ADMIN, Role.AUTHOR)
  addTransition(@Body() body: any) {
    return this.service.addTransition(body);
  }

  @Delete('steps/:id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  removeStep(@Param('id') id: string) {
    return this.service.removeStep(id);
  }
}
