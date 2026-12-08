import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePublicationDto, UpdatePublicationDto } from './dto/publication.dto';

@Injectable()
export class PublicationsService {
  constructor(private prisma: PrismaService) {}

  async findAll(search?: string, status?: string, role?: string) {
    const viewer = role === 'VIEWER';
    return this.prisma.publication.findMany({
      where: {
        ...(viewer ? { status: 'PUBLISHED' as const } : status ? { status: status as any } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        _count: { select: { dataModules: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: string, role?: string) {
    const pub = await this.prisma.publication.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, fullName: true } },
        _count: { select: { dataModules: true } },
      },
    });
    if (!pub) throw new NotFoundException('Publication not found');
    if (role === 'VIEWER' && pub.status !== 'PUBLISHED') {
      throw new ForbiddenException('This publication is not published.');
    }
    return pub;
  }

  // Returns the full TOC tree of data modules for a publication.
  async getToc(id: string, role?: string) {
    await this.findOne(id, role);
    const modules = await this.prisma.dataModule.findMany({
      where: { publicationId: id },
      select: {
        id: true,
        dmc: true,
        title: true,
        type: true,
        status: true,
        parentId: true,
        orderIndex: true,
      },
      orderBy: [{ orderIndex: 'asc' }, { title: 'asc' }],
    });

    const byId = new Map<string, any>();
    modules.forEach((m) => byId.set(m.id, { ...m, children: [] }));
    const roots: any[] = [];
    byId.forEach((node) => {
      if (node.parentId && byId.has(node.parentId)) {
        byId.get(node.parentId).children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }

  create(dto: CreatePublicationDto, userId?: string) {
    const { status: _status, ...details } = dto;
    return this.prisma.publication.create({
      data: { ...details, status: 'DRAFT', createdById: userId },
    });
  }

  async update(id: string, dto: UpdatePublicationDto) {
    const existing = await this.findOne(id);
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException('Only a draft publication can be edited.');
    }
    const { status: _status, ...details } = dto;
    return this.prisma.publication.update({ where: { id }, data: details });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.publication.delete({ where: { id } });
  }

  /**
   * Opens the next issue as a draft. The published issue is left unchanged.
   */
  async revise(id: string, userId?: string) {
    const source = await this.prisma.publication.findUnique({
      where: { id },
      include: {
        glossary: true,
        dataModules: {
          include: {
            ipcFigures: { include: { items: true } },
            faults: { include: { steps: { include: { transitionsFrom: true } } } },
            outgoingRefs: true,
          },
        },
      },
    });
    if (!source) throw new NotFoundException('Publication not found');
    if (source.status !== 'PUBLISHED' && source.status !== 'ARCHIVED') {
      throw new BadRequestException('Edit this publication directly until it is published.');
    }

    const issueNumber = nextIssueNumber(source.issueNumber);
    const code = await this.nextPublicationCode(source.code);

    return this.prisma.$transaction(
      async (tx) => {
        const created = await tx.publication.create({
          data: {
            code,
            title: source.title,
            description: source.description,
            modelIdent: source.modelIdent,
            issueNumber,
            issueDate: new Date(),
            language: source.language,
            status: 'DRAFT',
            security: source.security,
            applicability: source.applicability,
            thumbnailUrl: source.thumbnailUrl,
            createdById: userId,
          },
        });

        const idMap = new Map<string, string>();
        const pending = [...source.dataModules];
        while (pending.length) {
          const index = pending.findIndex((mod) => !mod.parentId || idMap.has(mod.parentId));
          const mod = pending.splice(index < 0 ? 0 : index, 1)[0];
          const dmc = await unusedValue(moduleIssueCode(mod.dmc, issueNumber), (candidate) =>
            tx.dataModule.findUnique({ where: { dmc: candidate } }),
          );
          const copy = await tx.dataModule.create({
            data: {
              dmc,
              title: mod.title,
              type: mod.type,
              status: 'DRAFT',
              security: mod.security,
              applicability: mod.applicability,
              version: 1,
              issueNumber,
              content: mod.content ?? [],
              contentText: mod.contentText,
              publicationId: created.id,
              parentId: mod.parentId ? idMap.get(mod.parentId) ?? null : null,
              orderIndex: mod.orderIndex,
            },
          });
          idMap.set(mod.id, copy.id);

          for (const fig of mod.ipcFigures) {
            await tx.ipcFigure.create({
              data: {
                dataModuleId: copy.id,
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

          for (const fault of mod.faults) {
            const faultCode = await unusedValue(`${fault.code}-I${issueNumber}`, (candidate) =>
              tx.fault.findUnique({ where: { code: candidate } }),
            );
            const faultCopy = await tx.fault.create({
              data: {
                dataModuleId: copy.id,
                code: faultCode,
                title: fault.title,
                description: fault.description,
              },
            });
            const stepIds = new Map<string, string>();
            for (const step of fault.steps) {
              const stepCopy = await tx.faultStep.create({
                data: {
                  faultId: faultCopy.id,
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
                await tx.faultTransition.create({
                  data: { fromId, toId, label: transition.label, orderIndex: transition.orderIndex },
                });
              }
            }
            const startStepId = fault.startStepId ? stepIds.get(fault.startStepId) : undefined;
            if (startStepId) {
              await tx.fault.update({ where: { id: faultCopy.id }, data: { startStepId } });
            }
          }
        }

        for (const mod of source.dataModules) {
          const fromId = idMap.get(mod.id);
          if (!fromId) continue;
          for (const ref of mod.outgoingRefs) {
            const toId = idMap.get(ref.toId);
            if (!toId) continue;
            await tx.crossReference.create({
              data: { fromId, toId, label: ref.label },
            });
          }
        }

        for (const term of source.glossary) {
          await tx.glossaryTerm.create({
            data: {
              publicationId: created.id,
              term: term.term,
              abbreviation: term.abbreviation,
              definition: term.definition,
            },
          });
        }

        return tx.publication.findUniqueOrThrow({ where: { id: created.id } });
      },
      { timeout: 60_000 },
    );
  }

  private async nextPublicationCode(code: string) {
    const match = code.match(/^(.*-)(\d{2,})$/);
    const base = match ? match[1] : `${code}-`;
    const start = match ? Number(match[2]) : 0;
    const width = match ? match[2].length : 2;
    for (let n = start + 1; n < start + 100; n++) {
      const candidate = `${base}${String(n).padStart(width, '0')}`;
      const exists = await this.prisma.publication.findUnique({ where: { code: candidate } });
      if (!exists) return candidate;
    }
    throw new BadRequestException('Could not assign a code for the new issue');
  }
}

function nextIssueNumber(current: string) {
  const match = current.match(/^(.*?)(\d+)$/);
  if (!match) return `${current}-2`;
  return `${match[1]}${String(Number(match[2]) + 1).padStart(match[2].length, '0')}`;
}

function moduleIssueCode(dmc: string, issueNumber: string) {
  return `${dmc}-I${issueNumber}`;
}

async function unusedValue(preferred: string, exists: (candidate: string) => Promise<unknown>) {
  for (let n = 0; n < 20; n++) {
    const candidate = n === 0 ? preferred : `${preferred}-${n}`;
    if (!(await exists(candidate))) return candidate;
  }
  throw new BadRequestException(`Could not assign a unique code for ${preferred}`);
}
