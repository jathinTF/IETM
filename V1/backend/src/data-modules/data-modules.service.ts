import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDataModuleDto, ReorderDto, UpdateDataModuleDto } from './dto/data-module.dto';
import { flattenContent } from './content.util';
import { assertDraftModule, assertDraftPublication } from '../common/draft-lock';

@Injectable()
export class DataModulesService {
  constructor(private prisma: PrismaService) {}

  async findOne(id: string, role?: string) {
    const dm = await this.prisma.dataModule.findUnique({
      where: { id },
      include: {
        publication: { select: { id: true, code: true, title: true, status: true } },
        media: true,
        ipcFigures: {
          include: {
            media: true,
            items: { include: { part: true } },
          },
          orderBy: { orderIndex: 'asc' },
        },
        faults: { select: { id: true, code: true, title: true, description: true } },
        outgoingRefs: {
          include: { to: { select: { id: true, dmc: true, title: true } } },
        },
        _count: { select: { annotations: true, children: true } },
      },
    });
    if (!dm) throw new NotFoundException('Data module not found');
    if (role === 'VIEWER' && (dm.status !== 'PUBLISHED' || dm.publication.status !== 'PUBLISHED')) {
      throw new ForbiddenException('This data module is not published.');
    }
    return dm;
  }

  async findByDmc(dmc: string, role?: string) {
    const dm = await this.prisma.dataModule.findUnique({ where: { dmc } });
    if (!dm) throw new NotFoundException('Data module not found');
    return this.findOne(dm.id, role);
  }

  async create(dto: CreateDataModuleDto) {
    await assertDraftPublication(this.prisma, dto.publicationId);
    const contentText = flattenContent(dto.content);
    return this.prisma.dataModule.create({
      data: {
        dmc: dto.dmc,
        title: dto.title,
        publicationId: dto.publicationId,
        type: dto.type,
        status: 'DRAFT',
        security: dto.security,
        applicability: dto.applicability,
        parentId: dto.parentId || null,
        orderIndex: dto.orderIndex ?? 0,
        content: dto.content ?? [],
        contentText,
      },
    });
  }

  async update(id: string, dto: UpdateDataModuleDto, userId?: string) {
    const existing = await this.prisma.dataModule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Data module not found');
    await assertDraftModule(this.prisma, id);

    const contentChanged = dto.content !== undefined;
    const contentText = contentChanged ? flattenContent(dto.content) : existing.contentText;
    const nextVersion = contentChanged ? existing.version + 1 : existing.version;

    // snapshot the previous version when content changes
    if (contentChanged) {
      await this.prisma.dataModuleVersion.create({
        data: {
          dataModuleId: id,
          version: existing.version,
          content: existing.content ?? undefined,
          contentText: existing.contentText,
          changeReason: dto.changeReason,
          changedById: userId,
        },
      });
    }

    return this.prisma.dataModule.update({
      where: { id },
      data: {
        title: dto.title,
        type: dto.type,
        security: dto.security,
        applicability: dto.applicability,
        parentId: dto.parentId,
        orderIndex: dto.orderIndex,
        ...(contentChanged ? { content: dto.content, contentText, version: nextVersion } : {}),
      },
    });
  }

  async getVersions(id: string) {
    return this.prisma.dataModuleVersion.findMany({
      where: { dataModuleId: id },
      include: { changedBy: { select: { id: true, fullName: true } } },
      orderBy: { version: 'desc' },
    });
  }

  async reorder(dto: ReorderDto) {
    const first = dto.items[0];
    if (first) {
      const module = await this.prisma.dataModule.findUnique({
        where: { id: first.id },
        select: { publicationId: true },
      });
      if (!module) throw new NotFoundException('Data module not found');
      await assertDraftPublication(this.prisma, module.publicationId);
    }
    await this.prisma.$transaction(
      dto.items.map((item) =>
        this.prisma.dataModule.update({
          where: { id: item.id },
          data: { parentId: item.parentId ?? null, orderIndex: item.orderIndex },
        }),
      ),
    );
    return { ok: true };
  }

  async addCrossReference(fromId: string, toId: string, label?: string) {
    return this.prisma.crossReference.upsert({
      where: { fromId_toId: { fromId, toId } },
      update: { label },
      create: { fromId, toId, label },
    });
  }

  async remove(id: string) {
    const dm = await this.prisma.dataModule.findUnique({ where: { id } });
    if (!dm) throw new NotFoundException('Data module not found');
    await assertDraftPublication(this.prisma, dm.publicationId);
    return this.prisma.dataModule.delete({ where: { id } });
  }

  async duplicate(id: string) {
    const existing = await this.prisma.dataModule.findUnique({
      where: { id },
      include: {
        ipcFigures: { include: { items: true } },
        faults: { include: { steps: { include: { transitionsFrom: true } } } },
      },
    });
    if (!existing) throw new NotFoundException('Data module not found');
    await assertDraftPublication(this.prisma, existing.publicationId);

    const suffix = Date.now().toString(36).slice(-4).toUpperCase();
    const created = await this.prisma.dataModule.create({
      data: {
        dmc: `${existing.dmc}-C${suffix}`,
        title: `${existing.title} (copy)`,
        type: existing.type,
        status: 'DRAFT',
        security: existing.security,
        applicability: existing.applicability,
        issueNumber: existing.issueNumber,
        publicationId: existing.publicationId,
        parentId: existing.parentId,
        orderIndex: existing.orderIndex + 1,
        content: existing.content ?? [],
        contentText: existing.contentText,
        version: 1,
      },
    });

    for (const fig of existing.ipcFigures) {
      await this.prisma.ipcFigure.create({
        data: {
          dataModuleId: created.id,
          figureNumber: fig.figureNumber,
          title: fig.title,
          mediaId: fig.mediaId,
          orderIndex: fig.orderIndex,
          items: {
            create: fig.items.map((item) => ({
              itemNumber: item.itemNumber,
              partId: item.partId,
              quantity: item.quantity,
              notes: item.notes,
              hotspotX: item.hotspotX,
              hotspotY: item.hotspotY,
            })),
          },
        },
      });
    }

    for (const fault of existing.faults) {
      const copy = await this.prisma.fault.create({
        data: {
          dataModuleId: created.id,
          code: `${fault.code}-C${suffix}`,
          title: fault.title,
          description: fault.description,
        },
      });
      const stepIds = new Map<string, string>();
      for (const step of fault.steps) {
        const stepCopy = await this.prisma.faultStep.create({
          data: {
            faultId: copy.id,
            kind: step.kind,
            text: step.text,
            detail: step.detail,
            mediaId: step.mediaId,
          },
        });
        stepIds.set(step.id, stepCopy.id);
      }
      for (const step of fault.steps) {
        for (const transition of step.transitionsFrom) {
          const fromId = stepIds.get(step.id);
          const toId = stepIds.get(transition.toId);
          if (!fromId || !toId) continue;
          await this.prisma.faultTransition.create({
            data: {
              fromId,
              toId,
              label: transition.label,
              orderIndex: transition.orderIndex,
            },
          });
        }
      }
      const startStepId = fault.startStepId ? stepIds.get(fault.startStepId) : undefined;
      if (startStepId) {
        await this.prisma.fault.update({ where: { id: copy.id }, data: { startStepId } });
      }
    }

    return this.findOne(created.id);
  }
}
