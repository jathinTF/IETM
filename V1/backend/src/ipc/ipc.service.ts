import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertDraftModule } from '../common/draft-lock';

@Injectable()
export class IpcService {
  constructor(private prisma: PrismaService) {}

  listParts(search?: string) {
    const q = search?.trim();
    return this.prisma.part.findMany({
      where: q
        ? {
            OR: [
              { partNumber: { contains: q, mode: 'insensitive' } },
              { name: { contains: q, mode: 'insensitive' } },
              { nsn: { contains: q, mode: 'insensitive' } },
              { cageCode: { contains: q, mode: 'insensitive' } },
              { manufacturer: { contains: q, mode: 'insensitive' } },
              { description: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {},
      orderBy: { partNumber: 'asc' },
      take: 500,
      include: { _count: { select: { items: true, markers: true } } },
    });
  }

  createPart(data: any) {
    return this.prisma.part.create({ data });
  }

  async updatePart(id: string, body: any) {
    const data: Record<string, string | null> = {};
    if (typeof body.partNumber === 'string' && body.partNumber.trim()) data.partNumber = body.partNumber.trim();
    if (typeof body.name === 'string') data.name = body.name.trim();
    if (body.description !== undefined) data.description = emptyToNull(body.description);
    if (body.nsn !== undefined) data.nsn = emptyToNull(body.nsn);
    if (body.cageCode !== undefined) data.cageCode = emptyToNull(body.cageCode);
    if (body.manufacturer !== undefined) data.manufacturer = emptyToNull(body.manufacturer);
    if (typeof body.unitOfMeasure === 'string' && body.unitOfMeasure.trim()) {
      data.unitOfMeasure = body.unitOfMeasure.trim();
    }
    try {
      return await this.prisma.part.update({ where: { id }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('A part with this part number already exists');
      }
      throw error;
    }
  }

  getPart(id: string) {
    return this.prisma.part.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            figure: {
              include: {
                media: { select: { id: true, title: true, type: true } },
                dataModule: {
                  select: {
                    id: true,
                    dmc: true,
                    title: true,
                    publication: { select: { id: true, code: true, title: true } },
                  },
                },
              },
            },
          },
        },
        markers: {
          include: { media: { select: { id: true, title: true, type: true } } },
        },
      },
    });
  }

  async createFigure(data: { dataModuleId: string; figureNumber: string; title: string; mediaId?: string; orderIndex?: number }) {
    await assertDraftModule(this.prisma, data.dataModuleId);
    return this.prisma.ipcFigure.create({ data });
  }

  getFigure(id: string) {
    return this.prisma.ipcFigure.findUnique({
      where: { id },
      include: { media: true, items: { include: { part: true } } },
    });
  }

  async addItem(data: {
    figureId: string;
    itemNumber: string;
    partId: string;
    quantity?: number;
    notes?: string;
    hotspotX?: number;
    hotspotY?: number;
  }) {
    const figure = await this.prisma.ipcFigure.findUnique({ where: { id: data.figureId } });
    if (!figure) throw new NotFoundException('Figure not found');
    await assertDraftModule(this.prisma, figure.dataModuleId);
    return this.prisma.ipcItem.create({ data, include: { part: true } });
  }

  async removeItem(id: string) {
    const item = await this.prisma.ipcItem.findUnique({ where: { id }, include: { figure: true } });
    if (!item) throw new NotFoundException('Item not found');
    await assertDraftModule(this.prisma, item.figure.dataModuleId);
    return this.prisma.ipcItem.delete({ where: { id } });
  }
}

function emptyToNull(value: unknown) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}
