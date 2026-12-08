import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { MediaType, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

function mediaTypeFromFile(mime: string, filename: string): MediaType {
  const type = (mime || '').toLowerCase();
  const ext = extname(filename || '').toLowerCase();
  if (type.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.tif', '.tiff'].includes(ext)) {
    return MediaType.IMAGE;
  }
  if (type.startsWith('video/') || ['.mp4', '.m4v', '.webm', '.mov', '.avi', '.mkv', '.ogv'].includes(ext)) {
    return MediaType.VIDEO;
  }
  if (type.startsWith('audio/') || ['.mp3', '.wav', '.ogg', '.m4a', '.aac'].includes(ext)) {
    return MediaType.AUDIO;
  }
  if (type === 'application/pdf' || type === 'application/x-pdf' || ext === '.pdf') {
    return MediaType.PDF;
  }
  if (type.includes('gltf') || type.includes('model') || ext === '.glb' || ext === '.gltf') {
    return MediaType.MODEL3D;
  }
  return MediaType.OTHER;
}

function cleanHighlight(value: unknown): Prisma.InputJsonValue | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const num = (key: string) => {
    const n = Number(raw[key]);
    return Number.isFinite(n) ? n : null;
  };
  if (raw.kind === 'rect') {
    const x = num('x');
    const y = num('y');
    const w = num('w');
    const h = num('h');
    if (x == null || y == null || w == null || h == null) return null;
    return {
      kind: 'rect',
      x: Math.min(100, Math.max(0, x)),
      y: Math.min(100, Math.max(0, y)),
      w: Math.min(100, Math.max(0.4, w)),
      h: Math.min(100, Math.max(0.4, h)),
    };
  }
  if (raw.kind === 'polygon' && Array.isArray(raw.points)) {
    const points = raw.points
      .map((point) => {
        if (!point || typeof point !== 'object') return null;
        const x = Number((point as { x?: unknown }).x);
        const y = Number((point as { y?: unknown }).y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        return {
          x: Math.min(100, Math.max(0, x)),
          y: Math.min(100, Math.max(0, y)),
        };
      })
      .filter((point): point is { x: number; y: number } => point != null)
      .slice(0, 60);
    if (points.length < 3) return null;
    return { kind: 'polygon', points };
  }
  if (raw.kind === 'faces') {
    const indicesOf = (value: unknown) =>
      Array.isArray(value)
        ? [...new Set(value.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n < 500000))].slice(0, 2000)
        : [];
    const indices = indicesOf(raw.indices);
    if (!indices.length) return null;
    const groups = Array.isArray(raw.groups)
      ? raw.groups
          .slice(0, 12)
          .map((group) => {
            if (!group || typeof group !== 'object') return null;
            const item = group as Record<string, unknown>;
            const groupIndices = indicesOf(item.indices);
            if (!groupIndices.length) return null;
            return {
              mesh: Math.max(0, Math.floor(Number(item.mesh) || 0)),
              primitive: Math.max(0, Math.floor(Number(item.primitive) || 0)),
              indices: groupIndices,
            };
          })
          .filter((group): group is { mesh: number; primitive: number; indices: number[] } => group != null)
      : [];
    const points = Array.isArray(raw.points)
      ? raw.points
          .map((point) => {
            if (!point || typeof point !== 'object') return null;
            const x = Number((point as { x?: unknown }).x);
            const y = Number((point as { y?: unknown }).y);
            if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
            return { x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) };
          })
          .filter((point): point is { x: number; y: number } => point != null)
          .slice(0, 60)
      : [];
    const camera = (key: string) => {
      const value = raw[key];
      return typeof value === 'string' && value.length <= 80 && /^[-0-9.a-zA-Z% ]+$/.test(value) ? value : undefined;
    };
    return {
      kind: 'faces',
      mesh: Math.max(0, Math.floor(num('mesh') ?? 0)),
      primitive: Math.max(0, Math.floor(num('primitive') ?? 0)),
      indices,
      ...(groups.length ? { groups } : {}),
      ...(points.length >= 3 ? { points } : {}),
      ...(camera('cameraOrbit') ? { cameraOrbit: camera('cameraOrbit') } : {}),
      ...(camera('cameraTarget') ? { cameraTarget: camera('cameraTarget') } : {}),
      ...(camera('fieldOfView') ? { fieldOfView: camera('fieldOfView') } : {}),
    };
  }
  return null;
}

function highlightWrite(value: unknown): { highlight: Prisma.InputJsonValue | typeof Prisma.DbNull } | Record<string, never> {
  const cleaned = cleanHighlight(value);
  if (cleaned === undefined) return {};
  if (cleaned === null) return { highlight: Prisma.DbNull };
  return { highlight: cleaned };
}

@ApiTags('media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(private prisma: PrismaService) {}

  @Get()
  findAll(
    @Query('dataModuleId') dataModuleId?: string,
    @Query('publicationId') publicationId?: string,
    @Query('type') type?: MediaType,
  ) {
    const where: any = {};
    if (dataModuleId) where.dataModuleId = dataModuleId;
    if (publicationId) where.dataModule = { publicationId };
    if (type) where.type = type;
    return this.prisma.mediaAsset.findMany({
      where,
      include: {
        dataModule: { select: { id: true, title: true } },
        _count: { select: { markers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('upload')
  @Roles(Role.ADMIN, Role.AUTHOR)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: process.env.UPLOAD_DIR || './uploads',
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 100 * 1024 * 1024 },
    }),
  )
  async upload(
    @UploadedFile() file: any,
    @Body() body: { title?: string; altText?: string; dataModuleId?: string },
    @CurrentUser('id') userId: string,
  ) {
    return this.prisma.mediaAsset.create({
      data: {
        filename: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        url: `/uploads/${file.filename}`,
        type: mediaTypeFromFile(file.mimetype, file.originalname),
        title: body.title || file.originalname,
        altText: body.altText,
        dataModuleId: body.dataModuleId || null,
        uploadedById: userId,
      },
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prisma.mediaAsset.findUnique({
      where: { id },
      include: {
        dataModule: { select: { id: true, title: true } },
        markers: {
          orderBy: { orderIndex: 'asc' },
          include: { part: true },
        },
      },
    });
  }

  // ---- Interactive part-location markers ------------------------------------

  @Get(':id/markers')
  listMarkers(@Param('id') id: string) {
    return this.prisma.mediaMarker.findMany({
      where: { mediaId: id },
      orderBy: { orderIndex: 'asc' },
      include: { part: true },
    });
  }

  @Post(':id/markers')
  @Roles(Role.ADMIN, Role.AUTHOR)
  async addMarker(
    @Param('id') id: string,
    @Body()
    body: {
      label?: string;
      x?: number;
      y?: number;
      position3d?: string;
      normal3d?: string;
      partId?: string;
      title?: string;
      description?: string;
      orderIndex?: number;
      highlight?: unknown;
    },
  ) {
    const count = await this.prisma.mediaMarker.count({ where: { mediaId: id } });
    return this.prisma.mediaMarker.create({
      data: {
        mediaId: id,
        label: body.label?.trim() || String(count + 1),
        x: body.x ?? null,
        y: body.y ?? null,
        position3d: body.position3d ?? null,
        normal3d: body.normal3d ?? null,
        partId: body.partId || null,
        title: body.title?.trim() || null,
        description: body.description?.trim() || null,
        orderIndex: body.orderIndex ?? count,
        ...highlightWrite(body.highlight),
      },
      include: { part: true },
    });
  }

  @Patch('markers/:markerId')
  @Roles(Role.ADMIN, Role.AUTHOR)
  updateMarker(
    @Param('markerId') markerId: string,
    @Body()
    body: {
      label?: string;
      x?: number;
      y?: number;
      position3d?: string;
      normal3d?: string;
      partId?: string | null;
      title?: string | null;
      description?: string | null;
      orderIndex?: number;
      highlight?: unknown;
    },
  ) {
    return this.prisma.mediaMarker.update({
      where: { id: markerId },
      data: {
        ...(body.label !== undefined ? { label: body.label } : {}),
        ...(body.x !== undefined ? { x: body.x } : {}),
        ...(body.y !== undefined ? { y: body.y } : {}),
        ...(body.position3d !== undefined ? { position3d: body.position3d } : {}),
        ...(body.normal3d !== undefined ? { normal3d: body.normal3d } : {}),
        ...(body.partId !== undefined ? { partId: body.partId } : {}),
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.orderIndex !== undefined ? { orderIndex: body.orderIndex } : {}),
        ...highlightWrite(body.highlight),
      },
      include: { part: true },
    });
  }

  @Delete('markers/:markerId')
  @Roles(Role.ADMIN, Role.AUTHOR)
  removeMarker(@Param('markerId') markerId: string) {
    return this.prisma.mediaMarker.delete({ where: { id: markerId } });
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.AUTHOR)
  remove(@Param('id') id: string) {
    return this.prisma.mediaAsset.delete({ where: { id } });
  }
}
