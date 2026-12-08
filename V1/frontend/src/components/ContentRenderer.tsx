import { AlertTriangle, Info, AlertOctagon, ExternalLink, FileText, Download } from 'lucide-react';
import { ContentBlock, MediaAsset } from '../lib/api';
import { RichText } from '../lib/rich-text';
import { assetUrl } from '../lib/public-url';

const admonition = {
  note: { icon: Info, cls: 'border-sky-300 bg-sky-50 text-sky-800', label: 'NOTE' },
  caution: {
    icon: AlertTriangle,
    cls: 'border-amber-300 bg-amber-50 text-amber-800',
    label: 'CAUTION',
  },
  warning: {
    icon: AlertOctagon,
    cls: 'border-rose-300 bg-rose-50 text-rose-800',
    label: 'WARNING',
  },
};

export function ContentRenderer({
  blocks,
  media,
  onNavigateRef,
}: {
  blocks: ContentBlock[];
  media: MediaAsset[];
  onNavigateRef?: (dmc: string) => void;
}) {
  if (!blocks?.length) {
    return (
      <div className="rounded-xl bg-white p-6 text-center text-sm text-slate-400 shadow-sm">
        This module has no content.
      </div>
    );
  }

  return (
    <div className="doc-prose space-y-5 rounded-lg border border-slate-200 bg-white p-4 text-slate-800 shadow-sm sm:p-8 md:p-10">
      {blocks.map((b) => {
        switch (b.type) {
          case 'heading': {
            const level = Number(b.level ?? 2);
            const Tag = level >= 4 ? 'h4' : level === 3 ? 'h3' : 'h2';
            const size =
              level >= 4 ? 'text-sm' : level === 3 ? 'text-base' : 'mt-2 text-xl';
            return (
              <Tag key={b.id} className={`${size} font-semibold text-slate-900`}>
                <RichText text={b.text} />
              </Tag>
            );
          }
          case 'paragraph':
            return (
              <p key={b.id} className="text-slate-800">
                <RichText text={b.text} />
              </p>
            );
          case 'note':
          case 'caution':
          case 'warning': {
            const a = admonition[b.type as keyof typeof admonition];
            const Icon = a.icon;
            return (
              <div key={b.id} className={`flex gap-3 rounded-lg border p-3.5 ${a.cls}`}>
                <Icon className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <div className="text-xs font-bold tracking-wide">{a.label}</div>
                  <div className="mt-0.5 text-sm">
                    <RichText text={b.text} />
                  </div>
                </div>
              </div>
            );
          }
          case 'list':
            return b.ordered ? (
              <ol key={b.id} className="list-decimal space-y-1 pl-6 text-slate-700">
                {b.items.map((it: string, i: number) => (
                  <li key={i}>
                    <RichText text={it} />
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={b.id} className="list-disc space-y-1 pl-6 text-slate-700">
                {b.items.map((it: string, i: number) => (
                  <li key={i}>
                    <RichText text={it} />
                  </li>
                ))}
              </ul>
            );
          case 'procedure':
            return (
              <ol key={b.id} className="space-y-3">
                {b.steps.map((s: any, i: number) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--color-brand-500)]/15 text-sm font-semibold text-[var(--color-brand-700)]">
                      {i + 1}
                    </span>
                    <div className="pt-0.5">
                      <div className="text-slate-800">
                        <RichText text={s.text} />
                      </div>
                      {s.substeps?.length > 0 && (
                        <ul className="mt-1.5 list-[lower-alpha] space-y-1 pl-5 text-sm text-slate-600">
                          {s.substeps.map((ss: string, j: number) => (
                            <li key={j}>
                              <RichText text={ss} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <div key={b.id} className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      {b.headers.map((h: string, i: number) => (
                        <th key={i} className="px-3 py-2 text-left font-semibold text-slate-700">
                          <RichText text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row: string[], i: number) => (
                      <tr key={i} className="border-t border-slate-200">
                        {row.map((cell, j) => (
                          <td key={j} className="px-3 py-2 text-slate-600">
                            <RichText text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'figure': {
            const m = media.find((x) => x.id === b.mediaId);
            const src = assetUrl(m?.url ?? b.url);
            return (
              <figure key={b.id} className="overflow-hidden rounded-lg border border-slate-200">
                {src ? (
                  <img src={src} alt={m?.altText ?? b.caption ?? ''} className="w-full" />
                ) : (
                  <div className="grid h-48 place-items-center bg-slate-100 text-sm text-slate-400">
                    Illustration placeholder
                  </div>
                )}
                {b.caption && (
                  <figcaption className="bg-slate-100 px-3 py-2 text-xs text-slate-500">
                    <RichText text={b.caption} />
                  </figcaption>
                )}
              </figure>
            );
          }
          case 'video': {
            const m = media.find((x) => x.id === b.mediaId);
            const src = assetUrl(m?.url ?? b.url);
            if (!src)
              return (
                <div key={b.id} className="grid h-40 place-items-center rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-400">
                  No video selected
                </div>
              );
            return (
              <figure key={b.id} className="overflow-hidden rounded-lg border border-slate-200">
                <video controls src={src} poster={b.poster} className="w-full bg-black" />
                {b.caption && (
                  <figcaption className="bg-slate-100 px-3 py-2 text-xs text-slate-500">
                    <RichText text={b.caption} />
                  </figcaption>
                )}
              </figure>
            );
          }
          case 'document': {
            const m = media.find((x) => x.id === b.mediaId);
            const src = assetUrl(m?.url ?? b.url);
            const name = b.name ?? m?.originalName ?? 'Document.pdf';
            if (!src)
              return (
                <div key={b.id} className="rounded-lg border border-slate-200 bg-slate-100 p-3 text-sm text-slate-400">
                  No document attached
                </div>
              );
            return (
              <div key={b.id} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2">
                  <FileText className="h-4 w-4 text-rose-500" />
                  <span className="flex-1 truncate text-sm text-slate-700">{b.caption ?? name}</span>
                  <a
                    href={src}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-brand-600)] hover:underline no-print"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Open
                  </a>
                </div>
                <iframe src={src} title={name} className="h-[480px] w-full bg-white no-print" />
              </div>
            );
          }
          case 'reference':
            return (
              <button
                key={b.id}
                onClick={() => onNavigateRef?.(b.targetDmc)}
                className="inline-flex items-center gap-1.5 text-sm text-[var(--color-brand-600)] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <RichText text={b.label ?? b.targetDmc} />
              </button>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
