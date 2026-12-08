import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Loader2, FileText, Film, Box, File as FileIcon, Check } from 'lucide-react';
import clsx from 'clsx';
import { api, MediaAsset, uploadMedia } from '../lib/api';
import { assetUrl } from '../lib/public-url';
import { Modal } from './Modal';

function MediaThumb({ m, selected }: { m: MediaAsset; selected?: boolean }) {
  return (
    <div
      className={clsx(
        'group relative aspect-square overflow-hidden rounded-lg border bg-[var(--color-ink-850)]',
        selected ? 'border-[var(--color-brand-500)] ring-2 ring-[var(--color-brand-500)]' : 'border-white/10',
      )}
    >
      {m.type === 'IMAGE' ? (
        <img src={assetUrl(m.url)} alt={m.altText ?? m.title ?? ''} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full place-items-center text-slate-500">
          {m.type === 'VIDEO' ? (
            <Film className="h-8 w-8" />
          ) : m.type === 'PDF' ? (
            <FileText className="h-8 w-8" />
          ) : m.type === 'MODEL3D' ? (
            <Box className="h-8 w-8" />
          ) : (
            <FileIcon className="h-8 w-8" />
          )}
        </div>
      )}
      {selected && (
        <div className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-[var(--color-brand-500)] text-white">
          <Check className="h-3 w-3" />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-0.5 text-[10px] text-slate-200">
        {m.title ?? m.originalName}
      </div>
    </div>
  );
}

export function MediaPicker({
  open,
  onClose,
  onSelect,
  dataModuleId,
  accept = 'image/*',
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (m: MediaAsset) => void;
  dataModuleId?: string;
  accept?: string;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<MediaAsset | null>(null);

  const { data: media } = useQuery({
    queryKey: ['media', dataModuleId ?? 'all'],
    queryFn: async () =>
      (await api.get<MediaAsset[]>('/media', { params: { dataModuleId } })).data,
    enabled: open,
  });

  const upload = useMutation({
    mutationFn: async (file: File) => uploadMedia(file, { dataModuleId, title: file.name }),
    onSuccess: (asset) => {
      qc.invalidateQueries({ queryKey: ['media'] });
      setSelected(asset);
    },
  });

  return (
    <Modal open={open} onClose={onClose} title="Select or upload a drawing" width="max-w-2xl">
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload.mutate(f);
        }}
      />

      <button
        className="mb-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-white/5 py-6 text-sm text-slate-300 hover:border-[var(--color-brand-500)]/50 hover:bg-white/10"
        onClick={() => fileRef.current?.click()}
        disabled={upload.isPending}
      >
        {upload.isPending ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Upload className="h-5 w-5" />
        )}
        {upload.isPending ? 'Uploading…' : 'Upload a drawing / image / PDF'}
      </button>

      <div className="grid max-h-[40vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
        {media?.map((m) => (
          <button key={m.id} onClick={() => setSelected(m)}>
            <MediaThumb m={m} selected={selected?.id === m.id} />
          </button>
        ))}
        {!media?.length && (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">
            No media yet. Upload your first drawing above.
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn-primary"
          disabled={!selected}
          onClick={() => {
            if (selected) {
              onSelect(selected);
              onClose();
            }
          }}
        >
          Insert
        </button>
      </div>
    </Modal>
  );
}
