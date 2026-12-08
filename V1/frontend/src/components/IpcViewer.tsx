import { useState } from 'react';
import { Package } from 'lucide-react';
import clsx from 'clsx';
import { IpcFigure } from '../lib/api';
import { assetUrl } from '../lib/public-url';

export function IpcViewer({ figures }: { figures: IpcFigure[] }) {
  const [activeFig, setActiveFig] = useState(0);
  const [activeItem, setActiveItem] = useState<string | null>(null);

  if (!figures?.length) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        No illustrated parts data for this module.
      </div>
    );
  }

  const figure = figures[activeFig];

  return (
    <div className="space-y-4">
      {figures.length > 1 && (
        <div className="flex gap-2">
          {figures.map((f, i) => (
            <button
              key={f.id}
              onClick={() => {
                setActiveFig(i);
                setActiveItem(null);
              }}
              className={clsx(
                'rounded-lg px-3 py-1.5 text-xs font-medium',
                i === activeFig
                  ? 'bg-[var(--color-brand-500)] text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10',
              )}
            >
              {f.figureNumber}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[var(--color-ink-850)]">
            {figure.media ? (
              <img src={assetUrl(figure.media.url)} alt={figure.title} className="w-full" />
            ) : (
              <div className="grid aspect-[4/3] place-items-center text-slate-600">
                <div className="text-center">
                  <Package className="mx-auto h-12 w-12" />
                  <div className="mt-2 text-sm">{figure.title}</div>
                  <div className="text-xs text-slate-500">Illustration not uploaded</div>
                </div>
              </div>
            )}
            {figure.items.map((it) =>
              it.hotspotX != null && it.hotspotY != null ? (
                <button
                  key={it.id}
                  onClick={() => setActiveItem(it.id)}
                  style={{ left: `${it.hotspotX}%`, top: `${it.hotspotY}%` }}
                  className={clsx(
                    'absolute -translate-x-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold transition-transform hover:scale-110',
                    activeItem === it.id
                      ? 'border-white bg-[var(--color-brand-500)] text-white scale-110'
                      : 'border-[var(--color-brand-400)] bg-[var(--color-ink-950)]/80 text-[var(--color-brand-300)]',
                  )}
                >
                  {it.itemNumber}
                </button>
              ) : null,
            )}
          </div>
          <div className="mt-2 text-center text-xs text-slate-500">
            {figure.figureNumber} — {figure.title}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="overflow-hidden rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-3 py-2 text-left">Item</th>
                  <th className="px-3 py-2 text-left">Part No.</th>
                  <th className="px-3 py-2 text-left">Qty</th>
                </tr>
              </thead>
              <tbody>
                {figure.items.map((it) => (
                  <tr
                    key={it.id}
                    onClick={() => setActiveItem(it.id)}
                    className={clsx(
                      'cursor-pointer border-t border-white/5 transition-colors',
                      activeItem === it.id ? 'bg-[var(--color-brand-500)]/10' : 'hover:bg-white/5',
                    )}
                  >
                    <td className="px-3 py-2 font-semibold text-[var(--color-brand-300)]">
                      {it.itemNumber}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-mono text-xs text-slate-200">{it.part.partNumber}</div>
                      <div className="text-xs text-slate-500">{it.part.name}</div>
                    </td>
                    <td className="px-3 py-2 text-slate-400">{it.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {activeItem &&
            (() => {
              const it = figure.items.find((x) => x.id === activeItem);
              if (!it) return null;
              return (
                <div className="mt-3 card p-4 text-sm">
                  <div className="font-mono text-xs text-[var(--color-brand-300)]">
                    {it.part.partNumber}
                  </div>
                  <div className="mt-1 font-medium text-white">{it.part.name}</div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-500">NSN</dt>
                      <dd className="text-slate-300">{it.part.nsn ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">CAGE</dt>
                      <dd className="text-slate-300">{it.part.cageCode ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Manufacturer</dt>
                      <dd className="text-slate-300">{it.part.manufacturer ?? '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">UoM</dt>
                      <dd className="text-slate-300">{it.part.unitOfMeasure}</dd>
                    </div>
                  </dl>
                </div>
              );
            })()}
        </div>
      </div>
    </div>
  );
}
