import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function assertDraftPublication(prisma: PrismaService, publicationId: string) {
  const publication = await prisma.publication.findUnique({
    where: { id: publicationId },
    select: { status: true },
  });
  if (!publication) throw new NotFoundException('Publication not found');
  if (publication.status !== 'DRAFT') {
    throw new BadRequestException('Only a draft publication can be edited.');
  }
}

export async function assertDraftModule(prisma: PrismaService, dataModuleId: string) {
  const dataModule = await prisma.dataModule.findUnique({
    where: { id: dataModuleId },
    select: { status: true, publication: { select: { status: true } } },
  });
  if (!dataModule) throw new NotFoundException('Data module not found');
  if (dataModule.status !== 'DRAFT' || dataModule.publication.status !== 'DRAFT') {
    throw new BadRequestException('This module can be edited only while it and the publication are drafts.');
  }
}
