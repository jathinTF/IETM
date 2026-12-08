import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Upload, Loader2, Trash2, Crosshair } from 'lucide-react';
import clsx from 'clsx';
import { api, IpcFigure, Part, uploadMedia } from '../lib/api';
import { assetUrl } from '../lib/public-url';
import { Modal, Field } from './Modal';

export function IpcEditor({
  dataModuleId,
  figures,
}: {
  dataModuleId: string;
  figures: IpcFigure[];
}) {
  const qc = useQueryClient();
  const [showAddFigure, setShowAddFigure] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [pending, setPending] = useState<{ figureId: string; x: number; y: number } | null>(null);
  const [activeFig, setActiveFig] = useState(0);
  const imgRef = useRef<HTMLDivElement>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ['dm', dataModuleId] });

  const removeItem = useMutation({
    mutationFn: async (id: string) => api.delete(`/ipc/items/${id}`),
    onSuccess: refresh,
  });

  if (!figures.length) {
    return (
      <div className="rounded-lg border border-dashed border-white/15 p-6 text-center">
        <p className="text-sm text-slate-400">No illustrations yet.</p>
        <button className="btn-primary mx-auto mt-3" onClick={() => setShowAddFigure(true)}>
          <Plus className="h-4 w-4" />
          Add illustration
        </button>
        <AddFigureModal
          open={showAddFigure}
          onClose={() => setShowAddFigure(false)}
          dataModuleId={dataModuleId}
          onCreated={refresh}
        />
      </div>
    );
  }

  const figure = figures[Math.min(activeFig, figures.length - 1)];

  const onImageClick = (e: React.MouseEvent) => {
    if (!placing || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPending({ figureId: figure.id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    setPlacing(false);
  };

  return (
    <div className="space-y-3 rounded-lg border border-white/10 bg-[var(--color-ink-850)] p-4">
      <div className="flex items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {figures.map((f, i) => (
            <button
              key={f.id}
              onClick={() => setActiveFig(i)}
              className={clsx(
                'rounded px-2.5 py-1 text-xs font-medium',
                i === activeFig ? 'bg-[var(--color-brand-500)] text-white' : 'bg-white/5 text-slate-300',
              )}
            >
              {f.figureNumber}
            </button>
          ))}
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setShowAddFigure(true)}>
            <Plus className="h-3 w-3" />
            Figure
          </button>
        </div>
        <button
          className={clsx('btn px-3 py-1.5 text-xs', placing ? 'bg-amber-500 text-black' : 'btn-ghost')}
          onClick={() => setPlacing((p) => !p)}
        >
          <Crosshair className="h-3.5 w-3.5" />
          {placing ? 'Click on drawing…' : 'Add callout'}
        </button>
      </div>

      <div
        ref={imgRef}
        onClick={onImageClick}
        className={clsx(
          'relative overflow-hidden rounded-lg border border-white/10 bg-[var(--color-ink-950)]',
          placing && 'cursor-crosshair ring-2 ring-amber-500',
        )}
      >
        {figure.media ? (
          <img src={assetUrl(figure.media.url)} alt={figure.title} className="w-full" draggable={false} />
        ) : (
          <div className="grid aspect-[4/3] place-items-center text-slate-600">No illustration</div>
        )}
        {figure.items.map((it) =>
          it.hotspotX != null && it.hotspotY != null ? (
            <div
              key={it.id}
              style={{ left: `${it.hotspotX}%`, top: `${it.hotspotY}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center rounded-full border-2 border-[var(--color-brand-400)] bg-[var(--color-ink-950)]/80 text-xs font-bold text-[var(--color-brand-300)]"
            >
              {it.itemNumber}
            </div>
          ) : null,
        )}
      </div>

      <table className="w-full text-sm">
        <thead className="text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="py-1 text-left">Item</th>
            <th className="py-1 text-left">Part</th>
            <th className="py-1 text-left">Qty</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {figure.items.map((it) => (
            <tr key={it.id} className="border-t border-white/5">
              <td className="py-1.5 font-semibold text-[var(--color-brand-300)]">{it.itemNumber}</td>
              <td className="py-1.5">
                <span className="font-mono text-xs text-slate-200">{it.part.partNumber}</span>
                <span className="ml-2 text-xs text-slate-500">{it.part.name}</span>
              </td>
              <td className="py-1.5 text-slate-400">{it.quantity}</td>
              <td className="py-1.5 text-right">
                <button className="text-rose-300 hover:text-rose-200" onClick={() => removeItem.mutate(it.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <AddFigureModal
        open={showAddFigure}
        onClose={() => setShowAddFigure(false)}
        dataModuleId={dataModuleId}
        onCreated={refresh}
      />
      {pending && (
        <AddItemModal
          pending={pending}
          onClose={() => setPending(null)}
          onCreated={refresh}
        />
      )}
    </div>
  );
}

function AddFigureModal({
  open,
  onClose,
  dataModuleId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  dataModuleId: string;
  onCreated: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [figureNumber, setFigureNumber] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      let mediaId: string | undefined;
      if (file) {
        const m = await uploadMedia(file, { dataModuleId, title });
        mediaId = m.id;
      }
      await api.post('/ipc/figures', { dataModuleId, figureNumber, title, mediaId });
      onCreated();
      onClose();
      setFigureNumber('');
      setTitle('');
      setFile(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add Illustration / Figure">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Figure no.">
            <input className="input" placeholder="FIG-1" value={figureNumber} onChange={(e) => setFigureNumber(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-white/5 py-5 text-sm text-slate-300 hover:bg-white/10"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          {file ? file.name : 'Upload exploded-view / assembly drawing'}
        </button>
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={!figureNumber.trim() || !title.trim() || busy} onClick={submit}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Add figure
          </button>
        </div>
      </div>
    </Modal>
  );
}

function AddItemModal({
  pending,
  onClose,
  onCreated,
}: {
  pending: { figureId: string; x: number; y: number };
  onClose: () => void;
  onCreated: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [itemNumber, setItemNumber] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newPart, setNewPart] = useState({ partNumber: '', name: '', nsn: '', manufacturer: '' });
  const [busy, setBusy] = useState(false);

  const { data: parts } = useQuery({
    queryKey: ['parts', search],
    queryFn: async () => (await api.get<Part[]>('/ipc/parts', { params: { search: search || undefined } })).data,
  });

  const submit = async () => {
    setBusy(true);
    try {
      let partId = selectedPart?.id;
      if (creatingNew) {
        const created = (await api.post<Part>('/ipc/parts', newPart)).data;
        partId = created.id;
      }
      if (!partId) return;
      await api.post('/ipc/items', {
        figureId: pending.figureId,
        itemNumber,
        partId,
        quantity,
        hotspotX: pending.x,
        hotspotY: pending.y,
      });
      onCreated();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Add callout / part">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Callout / item no.">
            <input className="input" placeholder="1" value={itemNumber} onChange={(e) => setItemNumber(e.target.value)} />
          </Field>
          <Field label="Quantity">
            <input type="number" min={1} className="input" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          </Field>
        </div>

        <div className="flex gap-2 text-xs">
          <button className={clsx('btn px-3 py-1.5', !creatingNew ? 'btn-primary' : 'btn-ghost')} onClick={() => setCreatingNew(false)}>
            Existing part
          </button>
          <button className={clsx('btn px-3 py-1.5', creatingNew ? 'btn-primary' : 'btn-ghost')} onClick={() => setCreatingNew(true)}>
            New part
          </button>
        </div>

        {creatingNew ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Part number *">
              <input className="input" value={newPart.partNumber} onChange={(e) => setNewPart({ ...newPart, partNumber: e.target.value })} />
            </Field>
            <Field label="Name *">
              <input className="input" value={newPart.name} onChange={(e) => setNewPart({ ...newPart, name: e.target.value })} />
            </Field>
            <Field label="NSN">
              <input className="input" value={newPart.nsn} onChange={(e) => setNewPart({ ...newPart, nsn: e.target.value })} />
            </Field>
            <Field label="Manufacturer">
              <input className="input" value={newPart.manufacturer} onChange={(e) => setNewPart({ ...newPart, manufacturer: e.target.value })} />
            </Field>
          </div>
        ) : (
          <div>
            <input className="input mb-2" placeholder="Search parts…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {parts?.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPart(p)}
                  className={clsx(
                    'block w-full rounded-md px-2 py-1.5 text-left text-sm',
                    selectedPart?.id === p.id ? 'bg-[var(--color-brand-500)]/15 text-[var(--color-brand-200)]' : 'hover:bg-white/5',
                  )}
                >
                  <span className="font-mono text-xs">{p.partNumber}</span>
                  <span className="ml-2 text-slate-400">{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            disabled={busy || !itemNumber.trim() || (creatingNew ? !newPart.partNumber.trim() || !newPart.name.trim() : !selectedPart)}
            onClick={submit}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Add callout
          </button>
        </div>
      </div>
    </Modal>
  );
}
