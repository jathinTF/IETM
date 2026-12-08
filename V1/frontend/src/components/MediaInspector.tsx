import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Plus,
  Trash2,
  MousePointerClick,
  Box,
  Loader2,
  RotateCcw,
  Search,
  MapPin,
  FileText,
  Film,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import clsx from 'clsx';
import { api, apiMessage, MediaAsset, MediaMarker, Part } from '../lib/api';
import { assetUrl } from '../lib/public-url';
import { useAuth } from '../lib/auth';
import type { ModelViewerElement } from '../model-viewer';
import {
  applyPartHighlight,
  clearPartHighlight,
  faceUnderPoint,
  isFacesHighlight,
  isPolygonHighlight,
  isRectHighlight,
  mergeFaceHighlights,
  pickModelPolygon,
  pointInPolygon,
  type FacesHighlight,
  type PartHighlight,
  type PolygonHighlight,
} from '../lib/part-highlight';

type MarkerInput = {
  label: string;
  title?: string;
  description?: string;
  partNumber?: string;
  nsn?: string;
  cageCode?: string;
  manufacturer?: string;
  unitOfMeasure?: string;
  partId?: string;
};

async function saveCatalogPart(input: MarkerInput) {
  const fields = {
    name: input.title?.trim() || 'Part',
    description: input.description?.trim() || '',
    nsn: input.nsn?.trim() || '',
    cageCode: input.cageCode?.trim() || '',
    manufacturer: input.manufacturer?.trim() || '',
    unitOfMeasure: input.unitOfMeasure?.trim() || 'EA',
    ...(input.partNumber?.trim() ? { partNumber: input.partNumber.trim() } : {}),
  };
  if (input.partId) {
    await api.patch(`/ipc/parts/${input.partId}`, fields);
    return input.partId;
  }
  const created = (
    await api.post<Part>('/ipc/parts', {
      ...fields,
      partNumber: input.partNumber?.trim() || `CUST-${Date.now()}`,
    })
  ).data;
  return created.id;
}

const markerTitle = (m: MediaMarker) => m.part?.name ?? m.title ?? `Item ${m.label}`;
const markerDesc = (m: MediaMarker) => m.description ?? m.part?.description ?? null;

function isPdfAsset(media?: MediaAsset | null) {
  if (!media) return false;
  const mime = (media.mimeType ?? '').toLowerCase();
  return media.type === 'PDF' || mime === 'application/pdf' || mime === 'application/x-pdf' || /\.pdf$/i.test(media.originalName ?? '');
}

function isVideoAsset(media?: MediaAsset | null) {
  if (!media || media.type === 'AUDIO') return false;
  const mime = (media.mimeType ?? '').toLowerCase();
  return media.type === 'VIDEO' || mime.startsWith('video/') || /\.(mp4|m4v|webm|mov|ogv|avi|mkv)$/i.test(media.originalName ?? '');
}

function isModelAsset(media?: MediaAsset | null) {
  if (!media) return false;
  const mime = (media.mimeType ?? '').toLowerCase();
  const file = `${media.originalName ?? ''} ${media.url ?? ''}`;
  return media.type === 'MODEL3D' || mime.includes('gltf') || mime.startsWith('model/') || /\.(glb|gltf)(\?|#|$)/i.test(file);
}

function hasSavedArea(marker: MediaMarker | null) {
  const highlight = marker?.highlight;
  return isPolygonHighlight(highlight) || isRectHighlight(highlight) || isFacesHighlight(highlight);
}

function markerIdAtPercent(markers: MediaMarker[], x: number, y: number) {
  for (let index = markers.length - 1; index >= 0; index--) {
    const highlight = markers[index].highlight;
    if (isPolygonHighlight(highlight) && pointInPolygon(x, y, highlight.points)) return markers[index].id;
    if (
      isRectHighlight(highlight) &&
      x >= highlight.x &&
      y >= highlight.y &&
      x <= highlight.x + highlight.w &&
      y <= highlight.y + highlight.h
    ) {
      return markers[index].id;
    }
  }
  return null;
}

type Draft =
  | { kind: '2d'; x: number; y: number; highlight?: PolygonHighlight }
  | { kind: '3d'; position3d: string; normal3d: string; highlight?: PartHighlight };

export function MediaInspector({ mediaId, onClose }: { mediaId: string; onClose: () => void }) {
  const { hasRole } = useAuth();
  const qc = useQueryClient();
  const canManage = hasRole('ADMIN', 'AUTHOR');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [playbackError, setPlaybackError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [highlighting, setHighlighting] = useState(false);
  const [formError, setFormError] = useState('');
  const [poly, setPoly] = useState<{ x: number; y: number }[]>([]);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [outline, setOutline] = useState<{ x: number; y: number }[] | null>(null);
  const [previewFaces, setPreviewFaces] = useState<FacesHighlight | null>(null);
  const [turning, setTurning] = useState(false);
  const [sides, setSides] = useState<{ highlight: FacesHighlight; position3d: string; normal3d: string } | null>(null);

  const imgWrapRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<ModelViewerElement>(null);
  const placeHostRef = useRef<HTMLDivElement | null>(null);
  const hideOutline = useRef(false);

  const { data: media, isLoading } = useQuery({
    queryKey: ['media', mediaId],
    queryFn: async () => (await api.get<MediaAsset>(`/media/${mediaId}`)).data,
  });

  const markers = useMemo(
    () => [...(media?.markers ?? [])].sort((a, b) => a.orderIndex - b.orderIndex),
    [media],
  );
  const is3d = isModelAsset(media);
  const isImage = media?.type === 'IMAGE';
  const isPdf = isPdfAsset(media);
  const isVideo = isVideoAsset(media);
  const src = assetUrl(media?.url);
  const canMap = isImage || is3d;
  const selected = markers.find((m) => m.id === selectedId) ?? null;

  useEffect(() => {
    setPlaybackError(false);
    setSelectedId(null);
    setHoverId(null);
    setEditMode(false);
    setDraft(null);
    setEditing(false);
    setHighlighting(false);
    setPoly([]);
    setCursor(null);
    setOutline(null);
    setPreviewFaces(null);
    setTurning(false);
    setSides(null);
    setFormError('');
  }, [mediaId]);

  useEffect(() => {
    setEditing(false);
    setHighlighting(false);
    setPreviewFaces(null);
    setTurning(false);
    setSides(null);
    setFormError('');
  }, [selectedId]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['media', mediaId] });
    qc.invalidateQueries({ queryKey: ['media', 'all'] });
  };

  const addMarker = useMutation({
    mutationFn: async (body: MarkerInput & Partial<MediaMarker>) => {
      const partId = body.partId || (body.title ? await saveCatalogPart(body) : undefined);
      return (
        await api.post<MediaMarker>(`/media/${mediaId}/markers`, {
          label: body.label,
          x: body.x,
          y: body.y,
          position3d: body.position3d,
          normal3d: body.normal3d,
          highlight: body.highlight,
          partId,
          title: body.title,
          description: body.description,
        })
      ).data;
    },
    onSuccess: (m) => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['parts'] });
      setDraft(null);
      setFormError('');
      setSelectedId(m.id);
    },
    onError: (error) => setFormError(apiMessage(error, 'Could not save this part')),
  });

  const updateMarker = useMutation({
    mutationFn: async (body: MarkerInput & { id: string; partId?: string }) => {
      const partId = await saveCatalogPart({ ...body, partId: body.partId });
      return (
        await api.patch<MediaMarker>(`/media/markers/${body.id}`, {
          label: body.label,
          title: body.title,
          description: body.description,
          partId,
        })
      ).data;
    },
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['parts'] });
      setEditing(false);
      setFormError('');
    },
    onError: (error) => setFormError(apiMessage(error, 'Could not update this part')),
  });

  const setHighlight = useMutation({
    mutationFn: async (body: { id: string; highlight: PartHighlight | null }) =>
      (await api.patch<MediaMarker>(`/media/markers/${body.id}`, { highlight: body.highlight })).data,
    onSuccess: () => {
      invalidate();
      setHighlighting(false);
      setOutline(null);
      setPreviewFaces(null);
      setTurning(false);
      setSides(null);
      setPoly([]);
      setHoverId(null);
      setFormError('');
    },
    onError: (error) => setFormError(apiMessage(error, 'Could not save the highlight')),
  });

  const removeMarker = useMutation({
    mutationFn: async (id: string) => api.delete(`/media/markers/${id}`),
    onSuccess: () => {
      invalidate();
      setSelectedId(null);
    },
  });

  const placing = (editMode && !draft) || highlighting;
  const normalView = !editMode && !highlighting && !draft;
  const hoverMarker = normalView ? markers.find((marker) => marker.id === hoverId) ?? null : null;
  const areaMarker = normalView ? hoverMarker : selected;
  const draftFaces = draft?.kind === '3d' && isFacesHighlight(draft.highlight) ? draft.highlight : null;
  const selectedFaces = isFacesHighlight(areaMarker?.highlight) ? areaMarker.highlight : null;
  const faceHighlight = previewFaces ?? (placing && !draft ? null : draftFaces ?? selectedFaces);
  const faceOwners = useMemo(() => {
    const owners = new Map<string, string>();
    for (const marker of markers) {
      if (!isFacesHighlight(marker.highlight)) continue;
      const groups = marker.highlight.groups?.length
        ? marker.highlight.groups
        : [{ mesh: marker.highlight.mesh, primitive: marker.highlight.primitive, indices: marker.highlight.indices }];
      for (const group of groups) {
        for (const face of group.indices) owners.set(`${group.mesh}:${group.primitive}:${face}`, marker.id);
      }
    }
    return owners;
  }, [markers]);

  useEffect(() => {
    if (!placing) {
      setPoly([]);
      setCursor(null);
      setTurning(false);
      setSides(null);
    }
  }, [placing]);

  useEffect(() => {
    setHoverId(null);
  }, [normalView]);

  useEffect(() => {
    const viewer = modelRef.current;
    if (!is3d || !viewer) return;
    const onCamera = (event: Event) => {
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      if (source !== 'user-interaction') return;
      hideOutline.current = true;
      setOutline(null);
      setPoly([]);
      setCursor(null);
    };
    viewer.addEventListener('camera-change', onCamera);
    return () => viewer.removeEventListener('camera-change', onCamera);
  }, [is3d, src]);

  useEffect(() => {
    const el = modelRef.current;
    if (!is3d || !el) return;
    const run = () => applyPartHighlight(el, faceHighlight);
    el.addEventListener('load', run);
    run();
    return () => {
      el.removeEventListener('load', run);
      clearPartHighlight(el);
    };
  }, [is3d, src, faceHighlight]);

  const percentPoint = (host: HTMLDivElement, clientX: number, clientY: number) => {
    const rect = host.getBoundingClientRect();
    return {
      x: +Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)).toFixed(2),
      y: +Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100)).toFixed(2),
    };
  };

  const pickOutline = (host: HTMLDivElement, points: { x: number; y: number }[]) => {
    const rect = host.getBoundingClientRect();
    if (!modelRef.current) return null;
    return pickModelPolygon(
      modelRef.current,
      points.map((p) => ({
        x: rect.left + (p.x / 100) * rect.width,
        y: rect.top + (p.y / 100) * rect.height,
      })),
    );
  };

  const save3dHighlight = (
    highlight: FacesHighlight,
    position3d: string,
    normal3d: string,
  ) => {
    hideOutline.current = true;
    setOutline(null);
    setTurning(false);
    setSides(null);
    if (highlighting && selected) {
      setPreviewFaces(highlight);
      setHighlight.mutate({ id: selected.id, highlight });
    } else {
      setPreviewFaces(null);
      setDraft({ kind: '3d', position3d, normal3d, highlight });
    }
    setPoly([]);
    setCursor(null);
    setFormError('');
  };

  const closePolygon = (host: HTMLDivElement, points: { x: number; y: number }[]) => {
    const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    if (is3d) {
      const picked = points.length >= 3 ? pickOutline(host, points) : null;
      if (points.length >= 3 && !picked && !sides) {
        setFormError('The outline missed the model. Click the corners on the part itself.');
        return;
      }
      if (points.length >= 3 && !picked) {
        setFormError('This side missed the model. Draw it again, or Close shape to keep the sides already outlined.');
        return;
      }
      if (points.length < 3 && !sides) {
        setFormError('Click at least 3 corners, then close the shape.');
        return;
      }
      const highlight = picked && sides ? mergeFaceHighlights(sides.highlight, picked.highlight) : picked?.highlight ?? sides!.highlight;
      save3dHighlight(highlight, picked?.position3d ?? sides!.position3d, picked?.normal3d ?? sides!.normal3d);
      return;
    }
    if (points.length < 3) {
      setFormError('Click at least 3 corners, then close the shape.');
      return;
    }
    const highlight: PolygonHighlight = { kind: 'polygon', points };
    if (highlighting && selected) setHighlight.mutate({ id: selected.id, highlight });
    else setDraft({ kind: '2d', x: +cx.toFixed(2), y: +cy.toFixed(2), highlight });
    setPoly([]);
    setCursor(null);
    setFormError('');
  };

  const turnModel = () => {
    if (turning) {
      setTurning(false);
      setFormError('');
      return;
    }
    const host = placeHostRef.current;
    if (poly.length >= 3 && host) {
      const picked = pickOutline(host, poly);
      if (!picked) {
        setFormError('The outline missed the model. Click the corners on the part itself.');
        return;
      }
      const highlight = sides ? mergeFaceHighlights(sides.highlight, picked.highlight) : picked.highlight;
      setSides({ highlight, position3d: picked.position3d, normal3d: picked.normal3d });
      setPreviewFaces(highlight);
      setPoly([]);
      setCursor(null);
    } else if (poly.length > 0) {
      setPoly([]);
      setCursor(null);
      setFormError('Add at least 3 corners on this side before turning. Those points were cleared.');
      setTurning(true);
      return;
    }
    setTurning(true);
    setFormError('');
  };

  const onPlaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placing) return;
    const host = e.currentTarget;
    const point = percentPoint(host, e.clientX, e.clientY);
    if (poly.length >= 3) {
      const rect = host.getBoundingClientRect();
      const firstX = rect.left + (poly[0].x / 100) * rect.width;
      const firstY = rect.top + (poly[0].y / 100) * rect.height;
      if (Math.hypot(e.clientX - firstX, e.clientY - firstY) <= 14) {
        closePolygon(host, poly);
        return;
      }
    }
    setPoly((pts) => [...pts, point].slice(0, 40));
    setFormError('');
  };

  const onPlaceMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placing || poly.length === 0) return;
    setCursor(percentPoint(e.currentTarget, e.clientX, e.clientY));
  };

  const rememberHover = (id: string | null) => {
    setHoverId((current) => (current === id ? current : id));
  };

  const onMarkerEnter = (id: string) => {
    if (normalView) rememberHover(id);
  };

  const onMarkerLeave = (id: string) => {
    setHoverId((current) => (current === id ? null : current));
  };

  const onModelHover = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!normalView || !modelRef.current) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const hit = faceUnderPoint(modelRef.current, event.clientX, event.clientY);
    rememberHover(hit ? faceOwners.get(`${hit.mesh}:${hit.primitive}:${hit.face}`) ?? null : null);
  };

  const onImageMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (placing) {
      onPlaceMove(event);
      return;
    }
    if (!normalView) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const point = percentPoint(event.currentTarget, event.clientX, event.clientY);
    rememberHover(markerIdAtPercent(markers, point.x, point.y));
  };

  const nextLabel = String(markers.length + 1);
  const draftOutline =
    draft?.kind === '3d' && isFacesHighlight(draft.highlight) ? draft.highlight.points : undefined;
  const closedOutline = hideOutline.current
    ? null
    : outline && outline.length >= 3
      ? outline
      : draftOutline && draftOutline.length >= 3
        ? draftOutline
        : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--color-ink-950)]">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-white/10 px-3 py-3 sm:gap-3 sm:px-5">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--color-brand-500)]/15 text-[var(--color-brand-300)]">
          {is3d ? (
            <Box className="h-5 w-5" />
          ) : isPdf ? (
            <FileText className="h-5 w-5" />
          ) : isVideo ? (
            <Film className="h-5 w-5" />
          ) : (
            <MapPin className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">
            {media?.title ?? media?.originalName ?? 'Media'}
          </div>
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            {canMap
              ? `${is3d ? '3D model' : 'Image'} · ${markers.length} part${markers.length !== 1 ? 's' : ''} mapped`
              : (media?.originalName ?? media?.type ?? 'File')}
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {(isPdf || isVideo) && src && (
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in new tab
            </a>
          )}
          {canManage && canMap && (
            <button
              onClick={() => {
                setEditMode((v) => !v);
                setDraft(null);
              }}
              className={clsx(
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium',
                editMode
                  ? 'bg-[var(--color-brand-500)] text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10',
              )}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{editMode ? 'Click to place part' : 'Add part location'}</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Viewer */}
        <div
          className={clsx(
            'flex shrink-0 overflow-auto p-4 sm:p-6 lg:min-h-0 lg:flex-1',
            isPdf ? 'min-h-[58vh] flex-col' : 'items-center justify-center',
            !isPdf && (draft || editing) ? 'h-[30vh] lg:h-auto' : 'min-h-[40vh] lg:h-auto',
          )}
        >
          {isLoading ? (
            <Loader2 className="h-8 w-8 animate-spin text-slate-500" />
          ) : is3d ? (
            <div
              ref={(node) => {
                if (is3d) placeHostRef.current = node;
              }}
              className="relative h-full min-h-[28vh] w-full lg:min-h-[60vh]"
              onMouseMove={onModelHover}
              onMouseLeave={() => normalView && rememberHover(null)}
            >
            <model-viewer
              ref={modelRef}
              src={src}
              alt={media?.title ?? ''}
              camera-controls
              {...(normalView && !hoverId ? { 'auto-rotate': true } : {})}
              shadow-intensity="1"
              touch-action="pan-y"
              style={{
                width: '100%',
                height: '100%',
                minHeight: 'inherit',
                background:
                  'radial-gradient(circle at 50% 30%, #1e293b 0%, var(--color-ink-950) 70%)',
                borderRadius: '0.75rem',
                cursor: placing && !turning ? 'crosshair' : 'grab',
              }}
            >
              {markers
                .filter((m) => m.position3d)
                .map((m) => (
                  <button
                    key={m.id}
                    slot={`hotspot-${m.id}`}
                    data-position={m.position3d!}
                    data-normal={m.normal3d ?? undefined}
                    onMouseEnter={() => onMarkerEnter(m.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(m.id);
                    }}
                    className={clsx(
                      'grid h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border text-[10px] font-bold shadow-lg',
                      selectedId === m.id || hoverId === m.id
                        ? 'border-white bg-[var(--color-brand-500)] text-white'
                        : 'border-[var(--color-brand-400)] bg-[var(--color-ink-950)]/90 text-[var(--color-brand-300)]',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
            </model-viewer>
            {placing && !turning && (
              <div
                className="absolute inset-0 cursor-crosshair"
                style={{ touchAction: 'none' }}
                onClick={onPlaceClick}
                onMouseMove={onPlaceMove}
              />
            )}
            {placing && poly.length > 0 && <PolygonOverlay points={poly} cursor={cursor} />}
            </div>
          ) : isImage ? (
            <div
              ref={(node) => {
                imgWrapRef.current = node;
                if (!is3d) placeHostRef.current = node;
              }}
              onClick={onPlaceClick}
              onMouseMove={onImageMove}
              onMouseLeave={() => normalView && rememberHover(null)}
              className={clsx(
                'relative inline-block max-h-full overflow-hidden rounded-xl border border-white/10 bg-white',
                placing && 'cursor-crosshair',
              )}
              style={placing ? { touchAction: 'none' } : undefined}
            >
              <img
                src={src}
                alt={media?.altText ?? media?.title ?? ''}
                className={clsx(
                  'block w-auto select-none',
                  draft || editing ? 'max-h-[26vh] lg:max-h-[78vh]' : 'max-h-[70vh] lg:max-h-[78vh]',
                )}
                draggable={false}
              />
              {markers
                .filter((m) => m.x != null && m.y != null)
                .map((m) => (
                  <button
                    key={m.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseEnter={() => onMarkerEnter(m.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(m.id);
                    }}
                    style={{ left: `${m.x}%`, top: `${m.y}%` }}
                    className={clsx(
                      'absolute grid h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border text-[10px] font-bold shadow-md',
                      selectedId === m.id || hoverId === m.id
                        ? 'z-10 border-white bg-[var(--color-brand-500)] text-white'
                        : 'border-[var(--color-brand-500)] bg-white/90 text-[var(--color-brand-700)]',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              {!draft && areaMarker && isPolygonHighlight(areaMarker.highlight) && (
                <PolygonOverlay points={areaMarker.highlight.points} closed />
              )}
              {!draft && areaMarker && isRectHighlight(areaMarker.highlight) && (
                <PolygonOverlay
                  closed
                  points={[
                    { x: areaMarker.highlight.x, y: areaMarker.highlight.y },
                    { x: areaMarker.highlight.x + areaMarker.highlight.w, y: areaMarker.highlight.y },
                    { x: areaMarker.highlight.x + areaMarker.highlight.w, y: areaMarker.highlight.y + areaMarker.highlight.h },
                    { x: areaMarker.highlight.x, y: areaMarker.highlight.y + areaMarker.highlight.h },
                  ]}
                />
              )}
              {draft?.kind === '2d' && isPolygonHighlight(draft.highlight) && (
                <PolygonOverlay points={draft.highlight.points} closed />
              )}
              {placing && <PolygonOverlay points={poly} cursor={cursor} />}
              {draft?.kind === '2d' && (
                <span
                  style={{ left: `${draft.x}%`, top: `${draft.y}%` }}
                  className="absolute z-10 grid h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 animate-pulse place-items-center rounded-full border border-dashed border-white bg-[var(--color-brand-500)]/70 text-[10px] font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          ) : isPdf && src ? (
            <iframe src={src} title={media?.title ?? media?.originalName ?? 'PDF'} className="min-h-[70vh] w-full flex-1 rounded-lg bg-white lg:min-h-0" />
          ) : isVideo && src ? (
            playbackError ? (
              <div className="max-w-md text-center">
                <Film className="mx-auto mb-3 h-10 w-10 text-slate-500" />
                <p className="text-sm text-slate-300">This video could not be played in the browser.</p>
                <a href={src} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-[var(--color-brand-300)] hover:underline">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open or download the file
                </a>
              </div>
            ) : (
              <video
                key={src}
                src={src}
                controls
                playsInline
                onError={() => setPlaybackError(true)}
                className="max-h-[78vh] w-full max-w-5xl rounded-lg bg-black"
              />
            )
          ) : src ? (
            <div className="max-w-md text-center">
              <p className="text-sm text-slate-400">This file cannot be previewed here.</p>
              <a href={src} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm text-[var(--color-brand-300)] hover:underline">
                <ExternalLink className="h-3.5 w-3.5" />
                Open or download the file
              </a>
            </div>
          ) : (
            <div className="text-center text-sm text-slate-500">No file is attached to this item.</div>
          )}
        </div>

        {/* Parts panel — images and 3D models only */}
        {(isLoading || canMap) && (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden border-t border-white/10 lg:w-[380px] lg:flex-none lg:border-l lg:border-t-0">
          {(editMode || highlighting) && (
            <div className="border-b border-white/10 bg-[var(--color-brand-500)]/5 px-4 py-2.5 text-xs text-slate-300">
              {turning ? (
                <>Drag to turn the model and scroll to zoom. Then click Draw this side and outline the part from this view.</>
              ) : is3d && (highlighting || editMode) && !draft ? (
                <>
                  Click each corner of the side you can see. Click Turn model to rotate and outline another side, then Close shape.
                </>
              ) : highlighting ? (
                <>Click each corner of this part. Click the first corner again, or Close shape, when the outline is finished.</>
              ) : draft ? (
                'Fill in the part details below, then save.'
              ) : (
                <>
                  <MousePointerClick className="mr-1 inline h-3.5 w-3.5" />
                  Click each corner of the part to draw its outline. The numbered pin is placed in the middle.
                </>
              )}
              {placing && (is3d || poly.length > 0) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {is3d && (
                    <button
                      type="button"
                      onClick={turnModel}
                      className="rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-white/15"
                    >
                      {turning ? 'Draw this side' : 'Turn model'}
                    </button>
                  )}
                  {poly.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPoly((pts) => pts.slice(0, -1))}
                      className="rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-white/15"
                    >
                      Undo point
                    </button>
                  )}
                  {(poly.length >= 3 || sides) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (placeHostRef.current) closePolygon(placeHostRef.current, poly);
                      }}
                      className="rounded-md bg-[var(--color-brand-500)] px-2 py-1 text-xs font-medium text-white"
                    >
                      Close shape
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {formError && !draft && !editing && <p className="px-4 py-2 text-xs text-rose-300">{formError}</p>}
          <div className="min-h-0 flex-1 overflow-y-auto">

          {draft && (
            <MarkerForm
              defaultLabel={nextLabel}
              busy={addMarker.isPending}
              error={formError}
              onCancel={() => {
                setDraft(null);
                setFormError('');
              }}
              onSave={(payload) =>
                addMarker.mutate({
                  ...payload,
                  highlight: draft.highlight,
                  ...(draft.kind === '2d'
                    ? { x: draft.x, y: draft.y }
                    : { position3d: draft.position3d, normal3d: draft.normal3d }),
                })
              }
            />
          )}

          <div className="border-b border-white/10 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Part list
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {markers.length === 0 && (
              <div className="px-4 py-10 text-center text-sm text-slate-500">
                No parts mapped to this {is3d ? 'model' : 'media'} yet.
              </div>
            )}
            {markers.map((m) => (
              <div
                key={m.id}
                onMouseEnter={() => onMarkerEnter(m.id)}
                onMouseLeave={() => onMarkerLeave(m.id)}
                onClick={() => setSelectedId(m.id)}
                className={clsx(
                  'flex cursor-pointer items-start gap-3 border-b border-white/5 px-4 py-2.5 transition-colors',
                  selectedId === m.id ? 'bg-[var(--color-brand-500)]/10' : hoverId === m.id ? 'bg-white/10' : 'hover:bg-white/5',
                )}
              >
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[var(--color-brand-500)] text-[11px] font-bold text-[var(--color-brand-300)]">
                  {m.label}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-200">{markerTitle(m)}</div>
                  {m.part?.partNumber && (
                    <div className="font-mono text-[11px] text-slate-500">{m.part.partNumber}</div>
                  )}
                </div>
                {canManage && editMode && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMarker.mutate(m.id);
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-white/5 hover:text-rose-300"
                    title="Remove marker"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Selected part description */}
          {selected && editing && (
            <MarkerForm
              defaultLabel={selected.label}
              busy={updateMarker.isPending}
              error={formError}
              editing
              initial={{
                label: selected.label,
                title: selected.part?.name ?? selected.title ?? '',
                description: selected.part?.description ?? selected.description ?? '',
                partNumber: selected.part?.partNumber ?? '',
                nsn: selected.part?.nsn ?? '',
                cageCode: selected.part?.cageCode ?? '',
                manufacturer: selected.part?.manufacturer ?? '',
                unitOfMeasure: selected.part?.unitOfMeasure ?? 'EA',
              }}
              onCancel={() => {
                setEditing(false);
                setFormError('');
              }}
              onSave={(payload) => updateMarker.mutate({ ...payload, id: selected.id, partId: selected.partId ?? undefined })}
            />
          )}

          {selected && !editing && (
            <div className="shrink-0 border-t border-white/10 bg-[var(--color-ink-900)] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--color-brand-500)] text-[11px] font-bold text-white">
                  {selected.label}
                </span>
                <div className="min-w-0 flex-1 text-sm font-semibold text-white">{markerTitle(selected)}</div>
                {canManage && hasSavedArea(selected) && !highlighting && (
                  <button
                    type="button"
                    disabled={setHighlight.isPending}
                    onClick={() => setHighlight.mutate({ id: selected.id, highlight: null })}
                    className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset area
                  </button>
                )}
                {canManage && (
                  <button
                    onClick={() => {
                      setHighlighting((on) => {
                        setOutline(null);
                        setPreviewFaces(null);
                        setPoly([]);
                        setTurning(false);
                        setSides(null);
                        return !on;
                      });
                      setEditMode(false);
                      setDraft(null);
                      setFormError('');
                    }}
                    className={clsx(
                      'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium',
                      highlighting
                        ? 'bg-[var(--color-brand-500)] text-white'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10',
                    )}
                  >
                    {highlighting ? 'Cancel' : 'Highlight'}
                  </button>
                )}
                {canManage && (
                  <button
                    onClick={() => {
                      setEditing(true);
                      setHighlighting(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-xs font-medium text-slate-300 hover:bg-white/10"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                )}
              </div>
              {selected.part?.partNumber && (
                <div className="mt-1 font-mono text-xs text-[var(--color-brand-300)]">
                  {selected.part.partNumber}
                </div>
              )}
              {markerDesc(selected) && (
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{markerDesc(selected)}</p>
              )}
              {selected.part && (
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-slate-500">NSN</dt>
                    <dd className="text-slate-300">{selected.part.nsn ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">CAGE</dt>
                    <dd className="text-slate-300">{selected.part.cageCode ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Manufacturer</dt>
                    <dd className="text-slate-300">{selected.part.manufacturer ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">UoM</dt>
                    <dd className="text-slate-300">{selected.part.unitOfMeasure ?? 'EA'}</dd>
                  </div>
                </dl>
              )}
              {is3d && (
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <RotateCcw className="h-3 w-3" /> Drag to rotate · scroll to zoom
                </div>
              )}
            </div>
          )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

function PolygonOverlay({
  points,
  cursor,
  closed = false,
}: {
  points: { x: number; y: number }[];
  cursor?: { x: number; y: number } | null;
  closed?: boolean;
}) {
  if (!points.length) return null;
  const outline = closed ? points : cursor ? [...points, cursor] : points;
  return (
    <>
      <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {points.length >= 3 && (
          <polygon
            points={points.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="rgba(37,99,235,0.34)"
            stroke="#1d4ed8"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {!closed && outline.length > 1 && (
          <polyline
            points={outline.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="#1d4ed8"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {points.map((p, index) => (
        <span
          key={`${p.x}-${p.y}-${index}`}
          className="pointer-events-none absolute z-[6] rounded-full border border-[#1d4ed8]"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: closed ? 4 : index === 0 ? 7 : 5,
            height: closed ? 4 : index === 0 ? 7 : 5,
            transform: 'translate(-50%, -50%)',
            background: !closed && index === 0 ? '#1d4ed8' : '#ffffff',
          }}
        />
      ))}
    </>
  );
}

function MarkerForm({
  defaultLabel,
  initial,
  editing = false,
  busy,
  error,
  onSave,
  onCancel,
}: {
  defaultLabel: string;
  initial?: MarkerInput;
  editing?: boolean;
  busy: boolean;
  error?: string;
  onSave: (payload: MarkerInput) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(initial?.label || defaultLabel);
  const [mode, setMode] = useState<'link' | 'custom'>(editing ? 'custom' : 'link');
  const [partQuery, setPartQuery] = useState('');
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [partNumber, setPartNumber] = useState(initial?.partNumber ?? '');
  const [nsn, setNsn] = useState(initial?.nsn ?? '');
  const [cageCode, setCageCode] = useState(initial?.cageCode ?? '');
  const [manufacturer, setManufacturer] = useState(initial?.manufacturer ?? '');
  const [unitOfMeasure, setUnitOfMeasure] = useState(initial?.unitOfMeasure ?? 'EA');

  const formRef = useRef<HTMLDivElement>(null);
  const { data: results, isFetching, isError } = useQuery({
    queryKey: ['parts', 'picker', partQuery],
    queryFn: async () =>
      (await api.get<Part[]>('/ipc/parts', { params: { search: partQuery || undefined } })).data,
    enabled: mode === 'link' && !selectedPart,
    placeholderData: keepPreviousData,
  });
  const shown = useMemo(() => {
    const q = partQuery.trim().toLowerCase();
    const list = results ?? [];
    const filtered = q
      ? list.filter((p) =>
          [p.name, p.partNumber, p.nsn, p.manufacturer, p.cageCode, p.description].some((value) =>
            (value ?? '').toLowerCase().includes(q),
          ),
        )
      : list;
    return filtered.slice(0, 30);
  }, [results, partQuery]);

  useEffect(() => {
    formRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const canSave =
    label.trim().length > 0 && (mode === 'link' ? !!selectedPart : title.trim().length > 0);

  return (
    <div ref={formRef} className="shrink-0 border-b border-white/10 bg-[var(--color-ink-900)] p-4">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-300)]">
        {editing ? 'Edit part' : 'New part marker'}
      </div>

      <div className="flex items-center gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="input w-16 text-center"
          placeholder="#"
          title="Callout label"
        />
        {!editing && (
        <div className="flex flex-1 overflow-hidden rounded-lg border border-white/10 text-xs">
          <button
            type="button"
            onClick={() => setMode('link')}
            className={clsx(
              'flex-1 py-1.5',
              mode === 'link'
                ? 'bg-[var(--color-brand-500)] text-white'
                : 'bg-white/5 text-slate-400 hover:bg-white/10',
            )}
          >
            Catalog part
          </button>
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={clsx(
              'flex-1 py-1.5',
              mode === 'custom'
                ? 'bg-[var(--color-brand-500)] text-white'
                : 'bg-white/5 text-slate-400 hover:bg-white/10',
            )}
          >
            Custom
          </button>
        </div>
        )}
      </div>

      {mode === 'link' ? (
        <div className="mt-2">
          {selectedPart ? (
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm text-slate-200">{selectedPart.name}</div>
                <div className="font-mono text-[11px] text-slate-500">{selectedPart.partNumber}</div>
              </div>
              <button
                onClick={() => setSelectedPart(null)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={partQuery}
                  onChange={(e) => setPartQuery(e.target.value)}
                  className="input pl-9"
                  placeholder="Search parts by number or name…"
                  autoFocus
                />
              </div>
              <div className="mt-1.5 max-h-56 overflow-y-auto rounded-lg border border-white/10">
                {isFetching && shown.length === 0 && <div className="px-3 py-2 text-xs text-slate-500">Searching…</div>}
                {isError && <div className="px-3 py-2 text-xs text-rose-300">Could not load parts.</div>}
                {shown.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPart(p)}
                    className="flex w-full flex-col items-start border-b border-white/5 px-3 py-1.5 text-left hover:bg-white/5"
                  >
                    <span className="text-sm text-slate-200">{p.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">{p.partNumber}</span>
                  </button>
                ))}
                {!isFetching && !isError && shown.length === 0 && (
                  <div className="px-3 py-2 text-xs text-slate-500">
                    No parts found — use Custom.
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input"
            placeholder="Part / component name"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input min-h-[70px]"
            placeholder="Description shown when this point is selected"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={partNumber}
              onChange={(e) => setPartNumber(e.target.value)}
              className="input"
              placeholder="Part number"
            />
            <input
              value={unitOfMeasure}
              onChange={(e) => setUnitOfMeasure(e.target.value)}
              className="input"
              placeholder="Unit of measure"
            />
            <input value={nsn} onChange={(e) => setNsn(e.target.value)} className="input" placeholder="NSN" />
            <input value={cageCode} onChange={(e) => setCageCode(e.target.value)} className="input" placeholder="CAGE" />
          </div>
          <input
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            className="input"
            placeholder="Manufacturer"
          />
        </div>
      )}

      <div className="mt-3 flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/5"
        >
          Cancel
        </button>
        <button
          disabled={!canSave || busy}
          onClick={() =>
            onSave(
              mode === 'link'
                ? { label: label.trim(), partId: selectedPart!.id }
                : {
                    label: label.trim(),
                    title: title.trim(),
                    description: description.trim(),
                    partNumber: partNumber.trim(),
                    nsn: nsn.trim(),
                    cageCode: cageCode.trim(),
                    manufacturer: manufacturer.trim(),
                    unitOfMeasure: unitOfMeasure.trim() || 'EA',
                  },
            )
          }
          className="btn-primary px-3 py-1.5 text-xs disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          {editing ? 'Save changes' : 'Save marker'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
    </div>
  );
}
