import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  Loader2,
  Trash2,
  FileText,
  Film,
  Box,
  File as FileIcon,
  Image,
  MapPin,
} from 'lucide-react';
import { api, MediaAsset, uploadMedia } from '../lib/api';
import { assetUrl } from '../lib/public-url';
import { useAuth } from '../lib/auth';
import { MediaInspector } from '../components/MediaInspector';

export function MediaPage() {
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const canManage = hasRole('ADMIN', 'AUTHOR');
  const [inspectId, setInspectId] = useState<string | null>(null);

  const { data: media } = useQuery({
    queryKey: ['media', 'all'],
    queryFn: async () => (await api.get<MediaAsset[]>('/media')).data,
  });

  const upload = useMutation({
    mutationFn: async (file: File) => uploadMedia(file, { title: file.name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['media'] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/media/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['media'] }),
  });

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Image className="h-6 w-6 text-rose-400" />
            <h1 className="text-2xl font-bold text-white">Media Library</h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            2D drawings, photos, interactive 3D models, PDFs and video — with mapped part locations
          </p>
        </div>
        {canManage && (
          <>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept="image/*,application/pdf,video/*,.glb,.gltf,model/gltf-binary,model/gltf+json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload.mutate(f);
              }}
            />
            <button className="btn-primary" onClick={() => fileRef.current?.click()} disabled={upload.isPending}>
              {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload
            </button>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {media?.map((m) => {
          const markerCount = m._count?.markers ?? 0;
          const file = `${m.originalName ?? ''} ${m.url ?? ''}`;
          const isModel = m.type === 'MODEL3D' || /\.(glb|gltf)(\?|#|$)/i.test(file);
          const isVideo = m.type === 'VIDEO' || /\.(mp4|m4v|webm|mov|ogv|avi|mkv)$/i.test(m.originalName ?? '');
          const isPdf = m.type === 'PDF' || /\.pdf$/i.test(m.originalName ?? '');
          return (
            <div
              key={m.id}
              onClick={() => setInspectId(m.id)}
              className="card group cursor-pointer overflow-hidden transition-colors hover:border-[var(--color-brand-500)]/40"
            >
              <div className="relative aspect-square bg-[var(--color-ink-850)]">
                {m.type === 'IMAGE' ? (
                  <img src={assetUrl(m.url)} alt={m.altText ?? ''} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center text-slate-500">
                    {isVideo ? (
                      <Film className="h-10 w-10" />
                    ) : isPdf ? (
                      <FileText className="h-10 w-10" />
                    ) : isModel ? (
                      <Box className="h-10 w-10 text-[var(--color-brand-400)]" />
                    ) : (
                      <FileIcon className="h-10 w-10" />
                    )}
                  </div>
                )}
                {isModel && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-[var(--color-brand-500)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                    3D
                  </span>
                )}
                {markerCount > 0 && (
                  <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    <MapPin className="h-3 w-3" />
                    {markerCount}
                  </span>
                )}
                {canManage && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      remove.mutate(m.id);
                    }}
                    className="absolute right-1.5 top-1.5 hidden rounded-md bg-black/60 p-1.5 text-rose-300 hover:bg-black/80 group-hover:block"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="p-2.5">
                <div className="truncate text-xs font-medium text-slate-200">
                  {m.title ?? m.originalName}
                </div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500">
                  {isModel ? '3D model' : isPdf ? 'PDF' : isVideo ? 'Video' : m.type}
                </div>
              </div>
            </div>
          );
        })}
        {!media?.length && (
          <div className="col-span-full py-16 text-center text-sm text-slate-500">
            No media uploaded yet.
          </div>
        )}
      </div>

      {inspectId && <MediaInspector mediaId={inspectId} onClose={() => setInspectId(null)} />}
    </div>
  );
}
