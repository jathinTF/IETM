import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  private toTsQuery(raw: string): string {
    return raw
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter(Boolean)
      .map((t) => `${t}:*`)
      .join(' & ');
  }

  async search(query: string, type?: string, publicationId?: string, role?: string) {
    if (!query || !query.trim()) {
      return { query, count: 0, results: [] };
    }
    const tsQuery = this.toTsQuery(query);

    const viewer = role === 'VIEWER';
    const modules = await this.prisma.dataModule.findMany({
      where: {
        ...(viewer ? { status: 'PUBLISHED' as const, publication: { status: 'PUBLISHED' as const } } : {}),
        ...(type ? { type: type as any } : {}),
        ...(publicationId ? { publicationId } : {}),
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { dmc: { contains: query, mode: 'insensitive' } },
          ...(tsQuery ? [{ contentText: { search: tsQuery } as any }] : []),
        ],
      },
      select: {
        id: true,
        dmc: true,
        title: true,
        type: true,
        contentText: true,
        publication: { select: { id: true, code: true, title: true } },
      },
      take: 50,
    });

    const results = modules.map((m) => ({
      id: m.id,
      dmc: m.dmc,
      title: m.title,
      type: m.type,
      publication: m.publication,
      snippet: this.buildSnippet(m.contentText, query),
    }));

    return { query, count: results.length, results };
  }

  private buildSnippet(text: string, query: string): string {
    if (!text) return '';
    const lower = text.toLowerCase();
    const term = query.toLowerCase().split(/\s+/)[0];
    const idx = lower.indexOf(term);
    if (idx === -1) return text.slice(0, 160) + (text.length > 160 ? '…' : '');
    const start = Math.max(0, idx - 60);
    const end = Math.min(text.length, idx + 100);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }
}
