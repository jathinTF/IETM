import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataModuleStatus, Prisma, PublicationStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { ApprovalActionName } from './dto/approval-decision.dto';

const WORKFLOW_ACTIONS = ['SUBMIT', 'WITHDRAW', 'APPROVE', 'RETURN', 'PUBLISH', 'ARCHIVE', 'REOPEN'];
const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  IN_REVIEW: 'In review',
  APPROVED: 'Approved',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

@Injectable()
export class ApprovalsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async queue(role: string) {
    const reviewPublications = role === 'AUTHOR' || role === 'REVIEWER' || role === 'ADMIN';
    const readyToPublish = role === 'ADMIN';
    const [publications, modules] = await Promise.all([
      reviewPublications
        ? this.prisma.publication.findMany({
            where: { status: { in: readyToPublish ? ['IN_REVIEW', 'APPROVED'] : ['IN_REVIEW'] } },
            select: { id: true, code: true, title: true, status: true, updatedAt: true },
            orderBy: { updatedAt: 'desc' },
          })
        : Promise.resolve([]),
      reviewPublications
        ? this.prisma.dataModule.findMany({
            where: { status: 'IN_REVIEW', type: { not: 'CONTAINER' }, publication: { status: 'DRAFT' } },
            select: {
              id: true,
              dmc: true,
              title: true,
              status: true,
              updatedAt: true,
              publication: { select: { id: true, code: true, title: true, status: true } },
            },
            orderBy: { updatedAt: 'desc' },
          })
        : Promise.resolve([]),
    ]);
    return { publications, modules };
  }

  history(entity: 'Publication' | 'DataModule', entityId: string) {
    return this.prisma.auditLog.findMany({
      where: { entity, entityId, action: { in: WORKFLOW_ACTIONS } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { fullName: true } } },
    });
  }

  async decidePublication(id: string, action: ApprovalActionName, comment: string, user: AuthUser) {
    const publication = await this.prisma.publication.findUnique({ where: { id } });
    if (!publication) throw new NotFoundException('Publication not found');
    const from = publication.status;

    if (action === 'submit') {
      this.assertRole(user.role, [Role.ADMIN, Role.AUTHOR]);
      if (from !== 'DRAFT') throw new BadRequestException('Only a draft publication can be submitted.');
      const modules = await this.prisma.dataModule.findMany({
        where: { publicationId: id, type: { not: 'CONTAINER' } },
        select: { title: true, status: true },
        orderBy: { orderIndex: 'asc' },
      });
      if (!modules.length) {
        throw new BadRequestException('Add at least one data module before submitting the publication.');
      }
      const open = modules.filter((mod) => mod.status !== 'APPROVED');
      if (open.length) {
        const names = open
          .slice(0, 8)
          .map((mod) => `${mod.title} (${STATUS_LABEL[mod.status] ?? mod.status})`)
          .join(', ');
        throw new BadRequestException(`Approve every data module first. Still open: ${names}`);
      }
      await this.prisma.publication.update({ where: { id }, data: { status: 'IN_REVIEW' } });
      await this.record(user.id, 'SUBMIT', 'Publication', id, comment, from, 'IN_REVIEW');
    } else if (action === 'withdraw') {
      this.assertRole(user.role, [Role.ADMIN, Role.AUTHOR]);
      if (from !== 'IN_REVIEW') throw new BadRequestException('Only a publication that is in review can be withdrawn.');
      await this.prisma.publication.update({ where: { id }, data: { status: 'DRAFT' } });
      await this.record(user.id, 'WITHDRAW', 'Publication', id, comment, from, 'DRAFT');
    } else if (action === 'approve') {
      this.assertRole(user.role, [Role.ADMIN, Role.REVIEWER]);
      if (from !== 'IN_REVIEW') throw new BadRequestException('Only a publication that is in review can be approved.');
      await this.prisma.publication.update({ where: { id }, data: { status: 'APPROVED' } });
      await this.record(user.id, 'APPROVE', 'Publication', id, comment, from, 'APPROVED');
    } else if (action === 'return') {
      this.assertRole(user.role, [Role.ADMIN, Role.REVIEWER]);
      if (from !== 'IN_REVIEW') throw new BadRequestException('Only a publication that is in review can be returned.');
      this.requireComment(comment);
      await this.prisma.publication.update({ where: { id }, data: { status: 'DRAFT' } });
      await this.record(user.id, 'RETURN', 'Publication', id, comment, from, 'DRAFT');
    } else if (action === 'publish') {
      this.assertRole(user.role, [Role.ADMIN]);
      if (from !== 'APPROVED') throw new BadRequestException('Approve the publication before it is published.');
      await this.prisma.$transaction([
        this.prisma.publication.update({ where: { id }, data: { status: 'PUBLISHED' } }),
        this.prisma.dataModule.updateMany({ where: { publicationId: id }, data: { status: 'PUBLISHED' } }),
      ]);
      await this.record(user.id, 'PUBLISH', 'Publication', id, comment, from, 'PUBLISHED');
    } else if (action === 'archive') {
      this.assertRole(user.role, [Role.ADMIN]);
      if (from !== 'PUBLISHED') throw new BadRequestException('Only a published publication can be archived.');
      await this.prisma.publication.update({ where: { id }, data: { status: 'ARCHIVED' } });
      await this.record(user.id, 'ARCHIVE', 'Publication', id, comment, from, 'ARCHIVED');
    } else {
      throw new BadRequestException('That action does not apply to a publication.');
    }

    return this.prisma.publication.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        _count: { select: { dataModules: true } },
      },
    });
  }

  async decideModule(id: string, action: ApprovalActionName, comment: string, user: AuthUser) {
    const dataModule = await this.prisma.dataModule.findUnique({
      where: { id },
      include: { publication: { select: { id: true, status: true } } },
    });
    if (!dataModule) throw new NotFoundException('Data module not found');
    if (dataModule.type === 'CONTAINER') {
      throw new BadRequestException('A section is not reviewed on its own. Submit the data modules inside it.');
    }
    if (dataModule.publication.status !== 'DRAFT' && action !== 'reopen') {
      throw new BadRequestException('Data modules are reviewed while the publication is still a draft.');
    }
    const from = dataModule.status;

    if (action === 'submit') {
      this.assertRole(user.role, [Role.ADMIN, Role.AUTHOR]);
      this.assertModule(from, 'DRAFT', 'Only a draft data module can be submitted.');
      await this.setModule(id, 'IN_REVIEW');
      await this.record(user.id, 'SUBMIT', 'DataModule', id, comment, from, 'IN_REVIEW');
    } else if (action === 'withdraw') {
      this.assertRole(user.role, [Role.ADMIN, Role.AUTHOR]);
      this.assertModule(from, 'IN_REVIEW', 'Only a data module that is in review can be withdrawn.');
      await this.setModule(id, 'DRAFT');
      await this.record(user.id, 'WITHDRAW', 'DataModule', id, comment, from, 'DRAFT');
    } else if (action === 'approve') {
      this.assertRole(user.role, [Role.ADMIN, Role.REVIEWER]);
      this.assertModule(from, 'IN_REVIEW', 'Only a data module that is in review can be approved.');
      await this.setModule(id, 'APPROVED');
      await this.record(user.id, 'APPROVE', 'DataModule', id, comment, from, 'APPROVED');
    } else if (action === 'return') {
      this.assertRole(user.role, [Role.ADMIN, Role.REVIEWER]);
      this.assertModule(from, 'IN_REVIEW', 'Only a data module that is in review can be returned.');
      this.requireComment(comment);
      await this.setModule(id, 'DRAFT');
      await this.record(user.id, 'RETURN', 'DataModule', id, comment, from, 'DRAFT');
    } else if (action === 'reopen') {
      this.assertRole(user.role, [Role.ADMIN, Role.AUTHOR]);
      if (dataModule.publication.status !== 'DRAFT') {
        throw new BadRequestException('Reopen a module only while the publication is a draft.');
      }
      this.assertModule(from, 'APPROVED', 'Only an approved data module can be reopened.');
      await this.setModule(id, 'DRAFT');
      await this.record(user.id, 'REOPEN', 'DataModule', id, comment, from, 'DRAFT');
    } else {
      throw new BadRequestException('That action does not apply to a data module.');
    }

    return this.prisma.dataModule.findUnique({
      where: { id },
      select: { id: true, title: true, status: true, publicationId: true },
    });
  }

  private assertRole(role: string, allowed: Role[]) {
    if (!allowed.includes(role as Role)) {
      throw new ForbiddenException('You do not have permission for this approval step.');
    }
  }

  private assertModule(status: DataModuleStatus, expected: DataModuleStatus, message: string) {
    if (status !== expected) throw new BadRequestException(message);
  }

  private requireComment(comment: string) {
    if (comment.trim().length < 3) {
      throw new BadRequestException('Explain what must be changed before returning this for revision.');
    }
  }

  private setModule(id: string, status: DataModuleStatus) {
    return this.prisma.dataModule.update({ where: { id }, data: { status } });
  }

  private record(
    userId: string,
    action: string,
    entity: string,
    entityId: string,
    comment: string,
    from: PublicationStatus | DataModuleStatus,
    to: PublicationStatus | DataModuleStatus,
  ) {
    const metadata: Prisma.InputJsonValue = { from, to, ...(comment ? { comment } : {}) };
    return this.audit.record({ userId, action, entity, entityId, metadata });
  }
}
