import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Search,
  Package,
  Plus,
  X,
  ChevronUp,
  ChevronDown,
  MapPin,
  FileStack,
  Factory,
  Layers,
  ExternalLink,
  Box,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import clsx from 'clsx';
import { api, Part, PartDetail } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Modal, Field } from '../components/Modal';
import { MediaInspector } from '../components/MediaInspector';

type SortKey = 'partNumber' | 'name' | 'manufacturer' | 'usage';

export function PartsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole('ADMIN', 'AUTHOR');
  const [search, setSearch] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('partNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [inspectMediaId, setInspectMediaId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['parts', search],
    queryFn: async () =>
      (await api.get<Part[]>('/ipc/parts', { params: { search: search || undefined } })).data,
  });

  const manufacturers = useMemo(
    () => Array.from(new Set((data ?? []).map((p) => p.manufacturer).filter(Boolean))) as string[],
    [data],
  );

  const usage = (p: Part) => (p._count?.items ?? 0) + (p._count?.markers ?? 0);

  const rows = useMemo(() => {
    let list = (data ?? []).filter((p) => !manufacturer || p.manufacturer === manufacturer);
    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'usage') cmp = usage(a) - usage(b);
      else cmp = (a[sortKey] ?? '').toString().localeCompare((b[sortKey] ?? '').toString());
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [data, manufacturer, sortKey, sortDir]);

  const illustrated = useMemo(() => (data ?? []).filter((p) => usage(p) > 0).length, [data]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'usage' ? 'desc' : 'asc');
    }
  };

  const SortHead = ({ k, label, className }: { k: SortKey; label: string; className?: string }) => (
    <th className={clsx('px-4 py-3 text-left', className)}>
      <button
        onClick={() => toggleSort(k)}
        className="inline-flex items-center gap-1 hover:text-slate-200"
      >
        {label}
        {sortKey === k &&
          (sortDir === 'asc' ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          ))}
      </button>
    </th>
  );

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-violet-400" />
            <h1 className="text-2xl font-bold text-white">Parts Catalog</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Searchable master parts list — click a part to see where it is used
          </p>
        </div>
        {canManage && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" />
            Add part
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatChip icon={Layers} color="#a78bfa" label="Total parts" value={data?.length ?? 0} />
        <StatChip icon={Factory} color="#38bdf8" label="Manufacturers" value={manufacturers.length} />
        <StatChip icon={FileStack} color="#34d399" label="Illustrated / used" value={illustrated} />
      </div>

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 w-full flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-9"
            placeholder="Search by part number, name, NSN or manufacturer…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input w-full sm:w-auto"
          value={manufacturer}
          onChange={(e) => setManufacturer(e.target.value)}
        >
          <option value="">All manufacturers</option>
          {manufacturers.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500">{rows.length} shown</span>
      </div>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <SortHead k="partNumber" label="Part Number" />
              <SortHead k="name" label="Name" />
              <th className="px-4 py-3 text-left">NSN</th>
              <th className="px-4 py-3 text-left">CAGE</th>
              <SortHead k="manufacturer" label="Manufacturer" />
              <SortHead k="usage" label="Usage" className="text-right" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : (
              rows.map((p) => {
                const u = usage(p);
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={clsx(
                      'cursor-pointer border-t border-white/5 transition-colors',
                      selectedId === p.id ? 'bg-[var(--color-brand-500)]/10' : 'hover:bg-white/5',
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-brand-300)]">
                      {p.partNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{p.name}</td>
                    <td className="px-4 py-3 text-slate-400">{p.nsn ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{p.cageCode ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{p.manufacturer ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {u > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-brand-500)]/15 px-2 py-0.5 text-xs font-medium text-[var(--color-brand-300)]">
                          <MapPin className="h-3 w-3" />
                          {u}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
            {!isLoading && !rows.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No parts found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedId && (
        <PartDrawer
          partId={selectedId}
          onClose={() => setSelectedId(null)}
          onOpenMedia={(mid) => setInspectMediaId(mid)}
        />
      )}

      <AddPartModal open={showAdd} onClose={() => setShowAdd(false)} />

      {inspectMediaId && (
        <MediaInspector mediaId={inspectMediaId} onClose={() => setInspectMediaId(null)} />
      )}
    </div>
  );
}

function StatChip({
  icon: Icon,
  color,
  label,
  value,
}: {
  icon: typeof Layers;
  color: string;
  label: string;
  value: number;
}) {
  return (
    <div className="card flex items-center gap-3 p-3">
      <span className="grid h-9 w-9 place-items-center rounded-lg" style={{ backgroundColor: `${color}22` }}>
        <Icon className="h-5 w-5" style={{ color }} />
      </span>
      <div>
        <div className="text-lg font-bold tabular-nums text-white">{value}</div>
        <div className="text-xs text-slate-400">{label}</div>
      </div>
    </div>
  );
}

function PartDrawer({
  partId,
  onClose,
  onOpenMedia,
}: {
  partId: string;
  onClose: () => void;
  onOpenMedia: (mediaId: string) => void;
}) {
  const { data: part, isLoading } = useQuery({
    queryKey: ['part', partId],
    queryFn: async () => (await api.get<PartDetail>(`/ipc/parts/${partId}`)).data,
  });

  const meta = [
    { label: 'NSN', value: part?.nsn },
    { label: 'CAGE code', value: part?.cageCode },
    { label: 'Manufacturer', value: part?.manufacturer },
    { label: 'Unit of measure', value: part?.unitOfMeasure },
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[var(--color-ink-900)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-white/10 p-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/15">
                <Package className="h-4 w-4 text-violet-400" />
              </span>
              <span className="font-mono text-sm text-[var(--color-brand-300)]">
                {part?.partNumber}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-white">{part?.name}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
            </div>
          ) : !part ? (
            <div className="py-10 text-center text-sm text-slate-500">Part not found.</div>
          ) : (
            <>
              {part.description && (
                <p className="text-sm leading-relaxed text-slate-300">{part.description}</p>
              )}

              <dl className="mt-4 grid grid-cols-2 gap-3">
                {meta.map((m) => (
                  <div key={m.label} className="rounded-lg border border-white/5 bg-white/5 p-2.5">
                    <dt className="text-[11px] uppercase tracking-wide text-slate-500">{m.label}</dt>
                    <dd className="mt-0.5 text-sm text-slate-200">{m.value || '—'}</dd>
                  </div>
                ))}
              </dl>

              {/* Where used — IPC figures */}
              <Section title="Where used" count={part.items.length}>
                {part.items.length === 0 ? (
                  <Empty>Not referenced in any illustrated parts catalog.</Empty>
                ) : (
                  part.items.map((it) => (
                    <Link
                      key={it.id}
                      to={`/publications/${it.figure.dataModule.publication.id}/dm/${it.figure.dataModule.id}`}
                      className="group flex items-center gap-3 rounded-lg border border-white/5 p-2.5 transition-colors hover:bg-white/5"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--color-brand-500)] text-[11px] font-bold text-[var(--color-brand-300)]">
                        {it.itemNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm text-slate-200">
                          {it.figure.title}
                          <span className="ml-1 text-xs text-slate-500">· Qty {it.quantity}</span>
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {it.figure.dataModule.title} · {it.figure.dataModule.publication.code}
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
                    </Link>
                  ))
                )}
              </Section>

              {/* Shown on media markers */}
              <Section title="Shown on drawings & 3D" count={part.markers.length}>
                {part.markers.length === 0 ? (
                  <Empty>No interactive markers reference this part.</Empty>
                ) : (
                  part.markers.map((mk) => (
                    <button
                      key={mk.id}
                      onClick={() => onOpenMedia(mk.media.id)}
                      className="group flex w-full items-center gap-3 rounded-lg border border-white/5 p-2.5 text-left transition-colors hover:bg-white/5"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--color-brand-500)]/15">
                        {mk.media.type === 'MODEL3D' ? (
                          <Box className="h-4 w-4 text-[var(--color-brand-300)]" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-emerald-400" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm text-slate-200">
                          {mk.media.title ?? 'Media'}
                          {mk.media.type === 'MODEL3D' && (
                            <span className="ml-1.5 rounded bg-[var(--color-brand-500)]/20 px-1 text-[9px] font-bold uppercase text-[var(--color-brand-300)]">
                              3D
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">Callout {mk.label}</div>
                      </div>
                      <MapPin className="h-4 w-4 shrink-0 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  ))
                )}
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}
        <span className="rounded-full bg-white/10 px-1.5 text-[10px] text-slate-300">{count}</span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-white/10 p-3 text-xs text-slate-500">{children}</div>;
}

function AddPartModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    partNumber: '',
    name: '',
    description: '',
    nsn: '',
    cageCode: '',
    manufacturer: '',
    unitOfMeasure: 'EA',
  });
  const [error, setError] = useState('');
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const create = useMutation({
    mutationFn: async () =>
      api.post('/ipc/parts', {
        partNumber: form.partNumber.trim(),
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        nsn: form.nsn.trim() || undefined,
        cageCode: form.cageCode.trim() || undefined,
        manufacturer: form.manufacturer.trim() || undefined,
        unitOfMeasure: form.unitOfMeasure.trim() || 'EA',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['parts'] });
      onClose();
      setForm({
        partNumber: '',
        name: '',
        description: '',
        nsn: '',
        cageCode: '',
        manufacturer: '',
        unitOfMeasure: 'EA',
      });
    },
    onError: (e: any) =>
      setError(e?.response?.data?.message?.toString() || 'Failed to create part (part number must be unique)'),
  });

  return (
    <Modal open={open} onClose={onClose} title="Add Part">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Part Number *">
            <input className="input" value={form.partNumber} onChange={(e) => set('partNumber', e.target.value)} />
          </Field>
          <Field label="Unit of measure">
            <input className="input" value={form.unitOfMeasure} onChange={(e) => set('unitOfMeasure', e.target.value)} />
          </Field>
        </div>
        <Field label="Name *">
          <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Description">
          <textarea
            className="input min-h-[70px]"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="NSN">
            <input className="input" value={form.nsn} onChange={(e) => set('nsn', e.target.value)} />
          </Field>
          <Field label="CAGE">
            <input className="input" value={form.cageCode} onChange={(e) => set('cageCode', e.target.value)} />
          </Field>
          <Field label="Manufacturer">
            <input className="input" value={form.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} />
          </Field>
        </div>

        {error && <div className="text-sm text-rose-400">{error}</div>}

        <div className="flex justify-end gap-2 pt-1">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={!form.partNumber.trim() || !form.name.trim() || create.isPending}
            onClick={() => {
              setError('');
              create.mutate();
            }}
          >
            {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create part
          </button>
        </div>
      </div>
    </Modal>
  );
}
