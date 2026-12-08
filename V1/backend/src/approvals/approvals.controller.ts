import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { ApprovalsService } from './approvals.service';
import { ApprovalDecisionDto } from './dto/approval-decision.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('approvals')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly service: ApprovalsService) {}

  @Get('queue')
  @Roles(Role.ADMIN, Role.AUTHOR, Role.REVIEWER)
  queue(@CurrentUser() user: AuthUser) {
    return this.service.queue(user.role);
  }

  @Get('publications/:id')
  @Roles(Role.ADMIN, Role.AUTHOR, Role.REVIEWER)
  publicationHistory(@Param('id') id: string) {
    return this.service.history('Publication', id);
  }

  @Get('modules/:id')
  @Roles(Role.ADMIN, Role.AUTHOR, Role.REVIEWER)
  moduleHistory(@Param('id') id: string) {
    return this.service.history('DataModule', id);
  }

  @Post('publications/:id')
  @Roles(Role.ADMIN, Role.AUTHOR, Role.REVIEWER)
  decidePublication(@Param('id') id: string, @Body() dto: ApprovalDecisionDto, @CurrentUser() user: AuthUser) {
    return this.service.decidePublication(id, dto.action, dto.comment?.trim() ?? '', user);
  }

  @Post('modules/:id')
  @Roles(Role.ADMIN, Role.AUTHOR, Role.REVIEWER)
  decideModule(@Param('id') id: string, @Body() dto: ApprovalDecisionDto, @CurrentUser() user: AuthUser) {
    return this.service.decideModule(id, dto.action, dto.comment?.trim() ?? '', user);
  }
}
