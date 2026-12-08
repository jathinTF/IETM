import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertDraftModule } from '../common/draft-lock';

@Injectable()
export class FaultsService {
  constructor(private prisma: PrismaService) {}

  async getFault(id: string) {
    const fault = await this.prisma.fault.findUnique({
      where: { id },
      include: {
        steps: {
          include: {
            media: true,
            transitionsFrom: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
    });
    if (!fault) throw new NotFoundException('Fault not found');
    return fault;
  }

  async createFault(data: { dataModuleId: string; code: string; title: string; description?: string }) {
    await assertDraftModule(this.prisma, data.dataModuleId);
    return this.prisma.fault.create({ data });
  }

  async addStep(data: {
    faultId: string;
    kind?: any;
    text: string;
    detail?: string;
    mediaId?: string;
    isStart?: boolean;
  }) {
    const fault = await this.prisma.fault.findUnique({ where: { id: data.faultId } });
    if (!fault) throw new NotFoundException('Fault not found');
    await assertDraftModule(this.prisma, fault.dataModuleId);
    return this.prisma.$transaction(async (tx) => {
      const step = await tx.faultStep.create({
        data: {
          faultId: data.faultId,
          kind: data.kind,
          text: data.text,
          detail: data.detail,
          mediaId: data.mediaId,
        },
      });
      if (data.isStart) {
        await tx.fault.update({ where: { id: data.faultId }, data: { startStepId: step.id } });
      }
      return step;
    });
  }

  async setStart(faultId: string, stepId: string) {
    const fault = await this.prisma.fault.findUnique({ where: { id: faultId } });
    if (!fault) throw new NotFoundException('Fault not found');
    await assertDraftModule(this.prisma, fault.dataModuleId);
    return this.prisma.fault.update({ where: { id: faultId }, data: { startStepId: stepId } });
  }

  async addTransition(data: { fromId: string; toId: string; label: string; orderIndex?: number }) {
    const step = await this.prisma.faultStep.findUnique({ where: { id: data.fromId }, include: { fault: true } });
    if (!step) throw new NotFoundException('Fault step not found');
    await assertDraftModule(this.prisma, step.fault.dataModuleId);
    return this.prisma.faultTransition.create({ data });
  }

  async removeStep(id: string) {
    const step = await this.prisma.faultStep.findUnique({ where: { id }, include: { fault: true } });
    if (!step) throw new NotFoundException('Fault step not found');
    await assertDraftModule(this.prisma, step.fault.dataModuleId);
    return this.prisma.faultStep.delete({ where: { id } });
  }
}
