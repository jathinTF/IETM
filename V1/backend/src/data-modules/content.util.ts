/**
 * Content blocks are a structured, interactive representation of a data module's body.
 * Each block has a `type` and type-specific fields. This is intentionally flexible so the
 * frontend can render rich, interactive technical content (warnings, procedures, tables, figures...).
 */
export type ContentBlock =
  | { id: string; type: 'heading'; level?: number; text: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'note' | 'caution' | 'warning'; text: string }
  | { id: string; type: 'list'; ordered?: boolean; items: string[] }
  | { id: string; type: 'procedure'; steps: { text: string; substeps?: string[] }[] }
  | { id: string; type: 'figure'; mediaId?: string; caption?: string }
  | { id: string; type: 'video'; mediaId?: string; url?: string; caption?: string }
  | { id: string; type: 'document'; mediaId?: string; url?: string; name?: string; caption?: string }
  | { id: string; type: 'table'; headers: string[]; rows: string[][] }
  | { id: string; type: 'reference'; targetDmc: string; label?: string };

function plain(text?: string | null): string {
  return (text ?? '').replace(/\{(\/?)(b|i|u|size|font)(?::[a-z]+)?\}/g, '');
}

/** Flatten content blocks to plain text for full-text search indexing. */
export function flattenContent(content: any): string {
  if (!content || !Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const block of content as ContentBlock[]) {
    switch (block.type) {
      case 'heading':
      case 'paragraph':
      case 'note':
      case 'caution':
      case 'warning':
        parts.push(plain(block.text));
        break;
      case 'list':
        parts.push(...block.items.map((item) => plain(item)));
        break;
      case 'procedure':
        for (const step of block.steps) {
          parts.push(plain(step.text));
          if (step.substeps) parts.push(...step.substeps.map((step) => plain(step)));
        }
        break;
      case 'figure':
      case 'video':
        if (block.caption) parts.push(plain(block.caption));
        break;
      case 'document':
        if (block.caption) parts.push(plain(block.caption));
        if ((block as any).name) parts.push((block as any).name);
        break;
      case 'table':
        parts.push(...block.headers.map((header) => plain(header)));
        for (const row of block.rows) parts.push(...row.map((cell) => plain(cell)));
        break;
      case 'reference':
        if (block.label) parts.push(plain(block.label));
        break;
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
