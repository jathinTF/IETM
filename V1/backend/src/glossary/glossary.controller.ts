import { Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { assertDraftPublication } from '../common/draft-lock';

class UpsertGlossaryDto {
  @IsString() term: string;
  @IsString() definition: string;
  @IsOptional() @IsString() abbreviation?: string;
  @IsOptional() @IsString() publicationId?: string;
}

@ApiTags('glossary')
@ApiBearerAuth()
@Controller()
export class GlossaryController {
  constructor(private prisma: PrismaService) {}

  @Get('publications/:id/glossary')
  async list(@Param('id') id: string, @CurrentUser() user?: AuthUser) {
    if (user?.role === 'VIEWER') {
      const publication = await this.prisma.publication.findUnique({ where: { id }, select: { status: true } });
      if (!publication || publication.status !== 'PUBLISHED') {
        throw new ForbiddenException('This publication is not published.');
      }
    }
    return this.prisma.glossaryTerm.findMany({
      where: { publicationId: id },
      orderBy: { term: 'asc' },
    });
  }

  @Post('glossary')
  @Roles(Role.ADMIN, Role.AUTHOR)
  async create(@Body() dto: UpsertGlossaryDto) {
    await assertDraftPublication(this.prisma, dto.publicationId!);
    return this.prisma.glossaryTerm.create({
      data: {
        publicationId: dto.publicationId!,
        term: dto.term,
        definition: dto.definition,
        abbreviation: dto.abbreviation,
      },
    });
  }

  @Patch('glossary/:termId')
  @Roles(Role.ADMIN, Role.AUTHOR)
  async update(@Param('termId') termId: string, @Body() dto: UpsertGlossaryDto) {
    const existing = await this.prisma.glossaryTerm.findUnique({ where: { id: termId } });
    if (!existing) throw new NotFoundException('Glossary term not found');
    await assertDraftPublication(this.prisma, existing.publicationId);
    return this.prisma.glossaryTerm.update({
      where: { id: termId },
      data: { term: dto.term, definition: dto.definition, abbreviation: dto.abbreviation },
    });
  }

  @Delete('glossary/:termId')
  @Roles(Role.ADMIN, Role.AUTHOR)
  async remove(@Param('termId') termId: string) {
    const existing = await this.prisma.glossaryTerm.findUnique({ where: { id: termId } });
    if (existing) await assertDraftPublication(this.prisma, existing.publicationId);
    return this.prisma.glossaryTerm.delete({ where: { id: termId } });
  }
}
