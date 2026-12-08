import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Link2,
  MessageSquarePlus,
  ShieldAlert,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Loader2,
  Printer,
  BookA,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Image as ImageIcon,
  LayoutList,
  Upload,
  Box,
  Copy,
  GitBranch,
  MapPin,
} from 'lucide-react';
import clsx from 'clsx';
import { api, ContentBlock, DataModule, MediaAsset, Publication, TocNode } from '../lib/api';
import { assetUrl } from '../lib/public-url';
import { MediaPicker } from '../components/MediaPicker';
import { TocTree } from '../components/TocTree';
import { ContentRenderer } from '../components/ContentRenderer';
import { ContentEditor } from '../components/ContentEditor';
import { IpcEditor } from '../components/IpcEditor';
import { FaultIsolation } from '../components/FaultIsolation';
import { IpcViewer } from '../components/IpcViewer';
import { GlossaryView } from '../components/GlossaryView';
import { MediaInspector } from '../components/MediaInspector';
import { Modal, Field } from '../components/Modal';
import { PublicationFormModal, publicationCanRevise, publicationIsEditable } from '../components/PublicationFormModal';
import { ApprovalActions } from '../components/ApprovalActions';
import { TypeIcon, typeMeta, statusColor, statusLabel } from '../lib/ui';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/config';
import { suggestDmc, templateById, templateForType, CONTENT_TEMPLATES } from '../lib/content-templates';

function firstLeaf(nodes: TocNode[]): TocNode | undefined {
  for (const n of nodes) {
    if (n.type !== 'CONTAINER') return n;
    const child = firstLeaf(n.children);
    if (child) return child;
  }
  return undefined;
}

type ReaderTab = 'content' | 'manuals' | 'drawings' | 'videos' | 'glossary';

const READER_TABS: { id: ReaderTab; label: string; icon: typeof LayoutList }[] = [
  { id: 'content', label: 'IETM Content', icon: LayoutList },
  { id: 'manuals', label: 'Manuals', icon: FileText },
  { id: 'drawings', label: 'Drawings', icon: ImageIcon },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'glossary', label: 'Glossary', icon: BookA },
];

// Flatten the TOC into the ordered sequence of navigable (non-container) leaves.
function flattenLeaves(nodes: TocNode[]): TocNode[] {
  const out: TocNode[] = [];
  for (const n of nodes) {
    if (n.type === 'CONTAINER') out.push(...flattenLeaves(n.children));
    else {
      out.push(n);
      if (n.children?.length) out.push(...flattenLeaves(n.children));
    }
  }
  return out;
}

// Find the breadcrumb path (titles) to a node id.
function pathTo(nodes: TocNode[], id: string, trail: string[] = []): string[] | null {
  for (const n of nodes) {
    const next = [...trail, n.title];
    if (n.id === id) return next;
    if (n.children?.length) {
      const found = pathTo(n.children, id, next);
      if (found) return found;
    }
  }
  return null;
}

const moduleTypes = [
  'DESCRIPTIVE',
  'PROCEDURAL',
  'FAULT',
  'IPC',
  'WIRING',
  'PROCESS',
  'CHECKLIST',
  'CONTAINER',
];

export function PublicationViewerPage() {
  const { id, dmId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const settings = useAppConfig();
  const canAuthor = hasRole('ADMIN', 'AUTHOR');
  const canReview = hasRole('ADMIN', 'AUTHOR', 'REVIEWER');

  const [selectedId, setSelectedId] = useState<string | undefined>(dmId);
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [showAddModule, setShowAddModule] = useState(false);
  const [showEditPublication, setShowEditPublication] = useState(false);
  const [tab, setTab] = useState<ReaderTab>('content');

  // edit mode
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBlocks, setEditBlocks] = useState<ContentBlock[]>([]);

  const { data: publication } = useQuery({
    queryKey: ['publication', id],
    queryFn: async () => (await api.get<Publication>(`/publications/${id}`)).data,
  });
  const publicationDraft = publicationIsEditable(publication?.status);

  const { data: toc } = useQuery({
    queryKey: ['toc', id],
    queryFn: async () => (await api.get<TocNode[]>(`/publications/${id}/toc`)).data,
  });

  useEffect(() => {
    if (!selectedId && toc?.length) {
      const leaf = firstLeaf(toc);
      if (leaf) setSelectedId(leaf.id);
    }
  }, [toc, selectedId]);

  const { data: dm, isLoading: dmLoading } = useQuery({
    queryKey: ['dm', selectedId],
    queryFn: async () => (await api.get<DataModule>(`/data-modules/${selectedId}`)).data,
    enabled: !!selectedId,
  });

  useEffect(() => {
    setEditing(false);
  }, [selectedId]);

  const { data: bookmarks } = useQuery({
    queryKey: ['bookmarks'],
    queryFn: async () => (await api.get('/bookmarks')).data as { dataModuleId: string }[],
  });
  const isBookmarked = useMemo(
    () => !!bookmarks?.some((b) => b.dataModuleId === selectedId),
    [bookmarks, selectedId],
  );

  const toggleBookmark = useMutation({
    mutationFn: async () => {
      if (isBookmarked) await api.delete(`/bookmarks/${selectedId}`);
      else await api.post('/bookmarks', { dataModuleId: selectedId, label: dm?.title });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookmarks'] }),
  });

  const saveModule = useMutation({
    mutationFn: async () =>
      api.patch(`/data-modules/${selectedId}`, {
        title: editTitle,
        content: editBlocks,
        changeReason: 'Edited via author console',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dm', selectedId] });
      qc.invalidateQueries({ queryKey: ['toc', id] });
      setEditing(false);
    },
  });

  const deleteModule = useMutation({
    mutationFn: async () => api.delete(`/data-modules/${selectedId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['toc', id] });
      setSelectedId(undefined);
    },
  });

  const duplicateModule = useMutation({
    mutationFn: async () => (await api.post<DataModule>(`/data-modules/${selectedId}/duplicate`)).data,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['toc', id] });
      setSelectedId(created.id);
      setEditing(false);
    },
  });

  const revisePublication = useMutation({
    mutationFn: async () => (await api.post<Publication>(`/publications/${id}/revise`)).data,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['publications'] });
      navigate(`/publications/${created.id}`);
    },
  });

  const startEdit = () => {
    if (!dm) return;
    setEditTitle(dm.title);
    setEditBlocks(Array.isArray(dm.content) ? (dm.content as ContentBlock[]) : []);
    setEditing(true);
  };

  const navigateToDmc = async (dmc: string) => {
    try {
      const res = await api.get<DataModule>(`/data-modules/by-dmc/${encodeURIComponent(dmc)}`);
      setSelectedId(res.data.id);
    } catch {
      /* ignore */
    }
  };

  const leaves = useMemo(() => (toc ? flattenLeaves(toc) : []), [toc]);
  const leafIndex = leaves.findIndex((n) => n.id === selectedId);
  const goTo = (delta: number) => {
    const next = leaves[leafIndex + delta];
    if (next) {
      setSelectedId(next.id);
      if (tab === 'glossary') setTab('content');
    }
  };
  const breadcrumb = useMemo(
    () => (toc && selectedId ? pathTo(toc, selectedId) ?? [] : []),
    [toc, selectedId],
  );
  const pickModule = (nodeId: string) => {
    setSelectedId(nodeId);
    setTocOpen(false);
    if (tab === 'glossary') setTab('content');
  };

  // Publication-wide media library powers the Manuals/Drawings/Videos tabs.
  const { data: pubMedia } = useQuery({
    queryKey: ['pubmedia', id],
    queryFn: async () =>
      (await api.get<MediaAsset[]>('/media', { params: { publicationId: id } })).data,
    enabled: !!id,
  });

  // Drawings tab shows both 2D images and interactive 3D models.
  const mediaMatchesTab = (m: MediaAsset, t: ReaderTab) => {
    if (t === 'manuals') return m.type === 'PDF';
    if (t === 'drawings') return m.type === 'IMAGE' || m.type === 'MODEL3D';
    if (t === 'videos') return m.type === 'VIDEO';
    return false;
  };
  const isMediaTab = tab === 'manuals' || tab === 'drawings' || tab === 'videos';
  const mediaForTab = useMemo(
    () => (pubMedia ?? []).filter((m) => mediaMatchesTab(m, tab)),
    [pubMedia, tab],
  );
  const [activeMediaId, setActiveMediaId] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (isMediaTab && !mediaForTab.find((m) => m.id === activeMediaId)) {
      setActiveMediaId(mediaForTab[0]?.id);
    }
  }, [isMediaTab, mediaForTab, activeMediaId]);
  const activeMedia = mediaForTab.find((m) => m.id === activeMediaId);

  const tabCount: Record<ReaderTab, number | null> = {
    content: null,
    manuals: (pubMedia ?? []).filter((m) => mediaMatchesTab(m, 'manuals')).length,
    drawings: (pubMedia ?? []).filter((m) => mediaMatchesTab(m, 'drawings')).length,
    videos: (pubMedia ?? []).filter((m) => mediaMatchesTab(m, 'videos')).length,
    glossary: null,
  };

  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [inspectMediaId, setInspectMediaId] = useState<string | null>(null);
  const uploadTargetId = selectedId ?? leaves[0]?.id;

  // Context-aware Prev/Next: navigate the media list on media tabs, data
  // modules on the content tab, and nothing on the glossary tab.
  const mediaIndex = isMediaTab ? mediaForTab.findIndex((m) => m.id === activeMediaId) : -1;
  const nav = isMediaTab
    ? {
        index: mediaIndex,
        total: mediaForTab.length,
        canPrev: mediaIndex > 0,
        canNext: mediaIndex >= 0 && mediaIndex < mediaForTab.length - 1,
        go: (delta: number) => {
          const next = mediaForTab[mediaIndex + delta];
          if (next) setActiveMediaId(next.id);
        },
      }
    : tab === 'glossary'
      ? { index: -1, total: 0, canPrev: false, canNext: false, go: (_delta: number) => {} }
      : {
          index: leafIndex,
          total: leaves.length,
          canPrev: leafIndex > 0,
          canNext: leafIndex >= 0 && leafIndex < leaves.length - 1,
          go: goTo,
        };

  // Scroll the reading pane back to the top whenever the visible item changes.
  const contentScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contentScrollRef.current?.scrollTo({ top: 0 });
  }, [selectedId, activeMediaId, tab]);

  const readerTabs = READER_TABS.filter(
    (item) => item.id !== 'glossary' || settings.features.glossary,
  );

  useEffect(() => {
    if (tab === 'glossary' && !settings.features.glossary) setTab('content');
  }, [tab, settings.features.glossary]);

  return (
    <div className="flex h-full flex-col bg-[#f4f6f8] text-slate-800">
      <header className="no-print flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <button
          onClick={() => navigate('/publications')}
          className="flex shrink-0 items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 sm:px-3"
          title="All publications"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Library</span>
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate font-serif text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
            {publication?.title ?? 'Interactive Electronic Technical Manual'}
          </div>
          <div className="hidden truncate text-xs text-slate-500 sm:block">
            Interactive Electronic Technical Manual · {settings.branding.org}
          </div>
        </div>
        <div className="hidden shrink-0 text-right text-xs leading-tight text-slate-500 sm:block">
          <div className="font-medium text-slate-700">IETM · Level IV</div>
          <div className="font-mono">{publication?.code}</div>
        </div>
      </header>

      <div className="no-print flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 sm:px-4">
        {tab !== 'glossary' && (
          <button
            type="button"
            onClick={() => {
              setTocOpen(true);
              setShowAnnotations(false);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            <LayoutList className="h-4 w-4" />
            Contents
          </button>
        )}
        <span className="min-w-0 flex-1 truncate font-medium">
          {breadcrumb.length ? breadcrumb.join('  ›  ') : publication?.title}
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1">
          {canAuthor && publicationIsEditable(publication?.status) && (
            <button
              onClick={() => setShowEditPublication(true)}
              className="btn-ghost px-2 py-1 text-xs"
              title="Edit publication details"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit publication</span>
            </button>
          )}
          {canAuthor && publicationCanRevise(publication?.status) && (
            <button
              onClick={() => {
                const ok = confirm(
                  `Issue ${publication?.issueNumber} stays published. A new draft issue will be opened so you can revise it.`,
                );
                if (ok) revisePublication.mutate();
              }}
              className="btn-ghost px-2 py-1 text-xs"
              title="Open the next issue as a draft"
              disabled={revisePublication.isPending}
            >
              {revisePublication.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <GitBranch className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Revise</span>
            </button>
          )}
          <button
            onClick={() => {
              qc.invalidateQueries({ queryKey: ['dm', selectedId] });
              qc.invalidateQueries({ queryKey: ['toc', id] });
            }}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </span>
      </div>
      {canReview && publication && (
        <div className="no-print border-b border-slate-200 bg-white px-4 py-3">
          <ApprovalActions target="publication" id={publication.id} status={publication.status} publicationId={publication.id} />
        </div>
      )}

      {/* Tabs */}
      <nav className="no-print flex items-stretch gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3">
        {readerTabs.map((t) => {
          const active = tab === t.id;
          const count = tabCount[t.id];
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={clsx(
                'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-[var(--color-brand-600)] text-[var(--color-brand-700)]'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              )}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {count != null && count > 0 && (
                <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Body: tree + main + annotations */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {(tocOpen || showAnnotations) && (
          <button
            type="button"
            className="absolute inset-0 z-20 bg-slate-900/40 lg:hidden"
            aria-label="Close panel"
            onClick={() => {
              setTocOpen(false);
              setShowAnnotations(false);
            }}
          />
        )}
        {/* Left navigation — a drawer on small screens, a column on large screens */}
        {tab !== 'glossary' && (
          <div
            className={clsx(
              'no-print absolute inset-y-0 left-0 z-30 flex w-[min(18rem,88vw)] flex-col border-r border-slate-200 bg-white shadow-xl lg:static lg:z-auto lg:w-72 lg:shrink-0 lg:shadow-none',
              tocOpen ? 'flex' : 'hidden lg:flex',
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 lg:hidden">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Contents</span>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close contents"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {canAuthor && publicationDraft && (
              <div className="border-b border-slate-200 p-3">
                {tab === 'content' ? (
                  <button
                    className="btn-primary w-full py-1.5 text-xs"
                    onClick={() => setShowAddModule(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add data module
                  </button>
                ) : (
                  <button
                    className="btn-primary w-full py-1.5 text-xs"
                    onClick={() => setShowMediaPicker(true)}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Add {tab === 'manuals' ? 'manual' : tab === 'drawings' ? 'drawing' : 'video'}
                  </button>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto p-3">
              {tab === 'content' ? (
                toc && (
                  <TocTree
                    nodes={toc}
                    activeId={selectedId}
                    onSelect={(n) => pickModule(n.id)}
                  />
                )
              ) : (
                <MediaList
                  items={mediaForTab}
                  kind={tab as 'manuals' | 'drawings' | 'videos'}
                  activeId={activeMediaId}
                  onSelect={(mediaId) => {
                    setActiveMediaId(mediaId);
                    setTocOpen(false);
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* Main pane */}
        <div className="flex min-w-0 flex-1 flex-col">
      <div ref={contentScrollRef} className="flex-1 overflow-y-auto bg-[#f4f6f8]">
        {tab === 'glossary' ? (
          <GlossaryView publicationId={id!} editable={publicationDraft} />
        ) : isMediaTab ? (
          <MediaViewer
            media={activeMedia}
            kind={tab as 'manuals' | 'drawings' | 'videos'}
            onInspect={(mid) => setInspectMediaId(mid)}
          />
        ) : dmLoading || !dm ? (
          <div className="py-20 text-center text-slate-500">
            {selectedId ? 'Loading module…' : 'Select a module from the table of contents.'}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl px-4 py-5 sm:px-8 sm:py-8">
            <div className="mb-6 border-b border-white/5 pb-5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <TypeIcon type={dm.type} className="h-4 w-4" />
                <span>{typeMeta[dm.type]?.label}</span>
                <span>·</span>
                <span className={clsx('badge', statusColor[dm.status])}>{statusLabel[dm.status] ?? dm.status}</span>
                {dm.security !== 'UNCLASSIFIED' && (
                  <span className="badge bg-rose-500/15 text-rose-300">
                    <ShieldAlert className="h-3 w-3" />
                    {dm.security}
                  </span>
                )}
              </div>

              {editing ? (
                <input
                  className="input mt-2 text-xl font-bold"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              ) : (
                <h1 className="mt-3 font-serif text-xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-2xl">
                  {dm.title}
                </h1>
              )}
              {canReview && (
                <div className="no-print mt-3">
                  <ApprovalActions
                    target="module"
                    id={dm.id}
                    status={dm.status}
                    publicationId={id}
                    publicationStatus={publication?.status}
                    moduleType={dm.type}
                  />
                </div>
              )}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="whitespace-nowrap font-mono text-xs text-slate-500">
                  {settings.authoring.showModuleCodes ? dm.dmc : ''}
                </span>
                <div className="flex items-center gap-1 no-print">
                  <span className="mr-1 text-xs text-slate-500">v{dm.version}</span>
                  {editing ? (
                    <>
                      <button
                        className="btn-primary px-2.5 py-1.5 text-xs"
                        disabled={saveModule.isPending}
                        onClick={() => saveModule.mutate()}
                      >
                        {saveModule.isPending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        Save
                      </button>
                      <button
                        className="btn-ghost px-2 py-1.5 text-xs"
                        onClick={() => setEditing(false)}
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {settings.features.bookmarks && (
                      <button
                        onClick={() => toggleBookmark.mutate()}
                        className={clsx(
                          'btn-ghost px-2 py-1.5',
                          isBookmarked && 'text-[var(--color-brand-300)]',
                        )}
                        title="Bookmark"
                      >
                        {isBookmarked ? (
                          <BookmarkCheck className="h-4 w-4" />
                        ) : (
                          <Bookmark className="h-4 w-4" />
                        )}
                      </button>
                      )}
                      {settings.features.annotations && (
                      <button
                        onClick={() => {
                          setShowAnnotations((s) => !s);
                          setTocOpen(false);
                        }}
                        className={clsx(
                          'btn-ghost px-2 py-1.5',
                          showAnnotations && 'bg-[var(--color-brand-500)]/15 text-[var(--color-brand-700)]',
                        )}
                        title="Annotations"
                      >
                        <MessageSquarePlus className="h-4 w-4" />
                        {dm._count.annotations > 0 && (
                          <span className="text-xs">{dm._count.annotations}</span>
                        )}
                      </button>
                      )}
                      {settings.features.print && (
                      <button
                        onClick={() => window.print()}
                        className="btn-ghost px-2 py-1.5"
                        title="Print / Export to PDF"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      )}
                      {canAuthor && publicationDraft && dm.status === 'DRAFT' && (
                        <button
                          onClick={startEdit}
                          className="btn-ghost px-2 py-1.5"
                          title="Edit content"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {canAuthor && publicationDraft && (
                        <button
                          className="btn-ghost px-2 py-1.5"
                          title="Duplicate module"
                          disabled={duplicateModule.isPending}
                          onClick={() => duplicateModule.mutate()}
                        >
                          {duplicateModule.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      )}
                      {canAuthor && publicationDraft && (
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${dm.title}"? This cannot be undone.`))
                              deleteModule.mutate();
                          }}
                          className="btn-ghost px-2 py-1.5 text-rose-300"
                          title="Delete module"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Body */}
            {editing ? (
              <>
                <ContentEditor blocks={editBlocks} onChange={setEditBlocks} dataModuleId={selectedId} />
                {dm.type === 'IPC' && (
                  <div className="mt-6">
                    <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Illustrated parts — drawings &amp; callouts
                    </div>
                    <IpcEditor dataModuleId={dm.id} figures={dm.ipcFigures} />
                  </div>
                )}
              </>
            ) : dm.type === 'FAULT' && dm.faults[0] ? (
              <>
                <ContentRenderer blocks={dm.content} media={dm.media} onNavigateRef={navigateToDmc} />
                <div className="mt-6">
                  <FaultIsolation faultId={dm.faults[0].id} />
                </div>
              </>
            ) : dm.type === 'IPC' ? (
              <>
                <ContentRenderer blocks={dm.content} media={dm.media} onNavigateRef={navigateToDmc} />
                <div className="mt-6">
                  <IpcViewer figures={dm.ipcFigures} />
                </div>
              </>
            ) : (
              <ContentRenderer blocks={dm.content} media={dm.media} onNavigateRef={navigateToDmc} />
            )}

            {!editing && dm.outgoingRefs?.length > 0 && (
              <div className="mt-8 rounded-lg border border-white/5 bg-[var(--color-ink-850)] p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Link2 className="h-3.5 w-3.5" />
                  Related modules
                </div>
                <div className="space-y-1">
                  {dm.outgoingRefs.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setSelectedId(r.to.id)}
                      className="block text-left text-sm text-[var(--color-brand-400)] hover:underline"
                    >
                      {r.label ?? r.to.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

          {/* Footer: breadcrumb + prev/next */}
          <div className="no-print flex flex-col gap-2 border-t border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <span className="min-w-0 truncate">
              {isMediaTab
                ? activeMedia?.title ?? '—'
                : breadcrumb.length
                  ? breadcrumb.join('  ›  ')
                  : '—'}
            </span>
            {nav.total > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => nav.go(-1)}
                  disabled={!nav.canPrev}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="tabular-nums text-slate-500">
                  {nav.index >= 0 ? nav.index + 1 : 0} / {nav.total}
                </span>
                <button
                  onClick={() => nav.go(1)}
                  disabled={!nav.canNext}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {showAnnotations && settings.features.annotations && selectedId && (
          <AnnotationsPanel dataModuleId={selectedId} onClose={() => setShowAnnotations(false)} />
        )}
      </div>

      <PublicationFormModal
        open={showEditPublication}
        publication={publication}
        onClose={() => setShowEditPublication(false)}
      />

      <AddModuleModal
        open={showAddModule}
        onClose={() => setShowAddModule(false)}
        publicationId={id!}
        toc={toc ?? []}
        onCreated={(newId) => setSelectedId(newId)}
      />

      {showMediaPicker && (
        <MediaPicker
          open={showMediaPicker}
          onClose={() => setShowMediaPicker(false)}
          dataModuleId={uploadTargetId}
          accept={
            tab === 'videos'
              ? 'video/*'
              : tab === 'manuals'
                ? 'application/pdf'
                : 'image/*,.glb,.gltf,model/gltf-binary,model/gltf+json'
          }
          onSelect={(m) => {
            qc.invalidateQueries({ queryKey: ['pubmedia', id] });
            setActiveMediaId(m.id);
          }}
        />
      )}

      {inspectMediaId && (
        <MediaInspector mediaId={inspectMediaId} onClose={() => setInspectMediaId(null)} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Left list of a publication's media of one kind (Manuals / Drawings / Videos).
// ---------------------------------------------------------------------------
function MediaList({
  items,
  kind,
  activeId,
  onSelect,
}: {
  items: MediaAsset[];
  kind: 'manuals' | 'drawings' | 'videos';
  activeId?: string;
  onSelect: (id: string) => void;
}) {
  const label = kind === 'manuals' ? 'manual' : kind === 'drawings' ? 'drawing' : 'video';
  if (!items.length) {
    return (
      <div className="px-2 py-8 text-center text-xs text-slate-500">
        No {label}s in this publication yet.
      </div>
    );
  }
  return (
    <div className="space-y-0.5">
      {items.map((m) => (
        <button
          key={m.id}
          onClick={() => onSelect(m.id)}
          className={clsx(
            'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm',
            m.id === activeId
              ? 'bg-[var(--color-brand-500)]/15 text-[var(--color-brand-200)]'
              : 'text-slate-300 hover:bg-white/5',
          )}
        >
          {kind === 'manuals' ? (
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          ) : kind === 'videos' ? (
            <Film className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          ) : m.type === 'MODEL3D' ? (
            <Box className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-400)]" />
          ) : (
            <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate">{m.title ?? m.originalName}</span>
              {m.type === 'MODEL3D' && (
                <span className="shrink-0 rounded bg-[var(--color-brand-500)]/20 px-1 text-[9px] font-bold uppercase text-[var(--color-brand-300)]">
                  3D
                </span>
              )}
            </span>
            {m.dataModule && (
              <span className="block truncate text-[11px] text-slate-500">{m.dataModule.title}</span>
            )}
            {!!m._count?.markers && (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                <MapPin className="h-3 w-3" />
                {m._count.markers} part{m._count.markers !== 1 ? 's' : ''} mapped
              </span>
            )}
          </span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main viewer for the selected manual (PDF), drawing (image) or video.
// ---------------------------------------------------------------------------
function MediaViewer({
  media,
  kind,
  onInspect,
}: {
  media?: MediaAsset;
  kind: 'manuals' | 'drawings' | 'videos';
  onInspect?: (mediaId: string) => void;
}) {
  if (!media) {
    const label = kind === 'manuals' ? 'manual' : kind === 'drawings' ? 'drawing' : 'video';
    return (
      <div className="py-20 text-center text-slate-500">
        Select a {label} from the list, or add one.
      </div>
    );
  }
  const is3d = media.type === 'MODEL3D';
  const src = assetUrl(media.url);
  const interactive = kind === 'drawings' && (media.type === 'IMAGE' || is3d);
  const markerCount = media._count?.markers ?? 0;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="no-print flex items-center gap-2 border-b border-white/5 px-4 py-2 text-sm text-slate-200">
        {kind === 'manuals' ? (
          <FileText className="h-4 w-4 text-rose-400" />
        ) : kind === 'videos' ? (
          <Film className="h-4 w-4 text-sky-400" />
        ) : is3d ? (
          <Box className="h-4 w-4 text-[var(--color-brand-400)]" />
        ) : (
          <ImageIcon className="h-4 w-4 text-emerald-400" />
        )}
        <span className="truncate font-medium">{media.title ?? media.originalName}</span>
        {media.dataModule && <span className="truncate text-xs text-slate-500">· {media.dataModule.title}</span>}
        <div className="ml-auto flex items-center gap-3">
          {interactive && onInspect && (
            <button
              onClick={() => onInspect(media.id)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-brand-500)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--color-brand-600)]"
            >
              <MapPin className="h-3.5 w-3.5" />
              {is3d ? 'Open 3D & parts' : 'Interactive parts'}
              {markerCount > 0 && ` (${markerCount})`}
            </button>
          )}
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-[var(--color-brand-400)] hover:underline"
          >
            Open in new tab
          </a>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-[#f4f6f8] p-6">
        {kind === 'manuals' ? (
          <iframe src={src} title={media.title} className="h-full min-h-[70vh] w-full rounded-lg bg-white" />
        ) : kind === 'videos' ? (
          <video src={src} controls className="mx-auto max-h-[80vh] w-full max-w-4xl rounded-lg bg-black" />
        ) : is3d ? (
          <model-viewer
            src={src}
            alt={media.title ?? ''}
            camera-controls
            auto-rotate
            shadow-intensity="1"
            touch-action="pan-y"
            style={{
              width: '100%',
              height: '100%',
              minHeight: '70vh',
              background: 'radial-gradient(circle at 50% 30%, #1e293b 0%, #0b1220 70%)',
              borderRadius: '0.5rem',
            }}
          />
        ) : (
          <img
            src={src}
            alt={media.altText ?? media.title ?? ''}
            className="mx-auto max-h-[80vh] rounded-lg bg-white"
          />
        )}
      </div>
    </div>
  );
}

function flattenToc(nodes: TocNode[], depth = 0): { id: string; label: string }[] {
  const out: { id: string; label: string }[] = [];
  for (const n of nodes) {
    out.push({ id: n.id, label: `${'— '.repeat(depth)}${n.title}` });
    if (n.children?.length) out.push(...flattenToc(n.children, depth + 1));
  }
  return out;
}

function AddModuleModal({
  open,
  onClose,
  publicationId,
  toc,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  publicationId: string;
  toc: TocNode[];
  onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const settings = useAppConfig();
  const [form, setForm] = useState({
    dmc: '',
    title: '',
    type: 'DESCRIPTIVE',
    parentId: '',
  });
  const [templateId, setTemplateId] = useState('description');
  const [error, setError] = useState('');
  const templateTouched = useRef(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const parents = useMemo(() => flattenToc(toc), [toc]);

  useEffect(() => {
    if (!open) return;
    const type = 'DESCRIPTIVE';
    templateTouched.current = false;
    setForm({
      dmc: settings.authoring.autoDmc ? suggestDmc(settings.authoring.dmcPrefix, type) : '',
      title: '',
      type,
      parentId: '',
    });
    setTemplateId(settings.authoring.seedTemplate ? templateForType(type).id : 'blank');
    setError('');
  }, [open, settings.authoring.autoDmc, settings.authoring.dmcPrefix, settings.authoring.seedTemplate]);

  const create = useMutation({
    mutationFn: async () =>
      (
        await api.post('/data-modules', {
          dmc: form.dmc,
          title: form.title,
          type: form.type,
          parentId: form.parentId || undefined,
          publicationId,
          content: templateById(templateId).blocks(),
        })
      ).data as DataModule,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['toc', publicationId] });
      onCreated(created.id);
      onClose();
    },
    onError: (e: any) => setError(e?.response?.data?.message?.toString() || 'Failed to create'),
  });

  const selectedTemplate = templateById(templateId);

  return (
    <Modal open={open} onClose={onClose} title="Add Data Module">
      <div className="space-y-4">
        <Field label="Data Module Code (DMC) *" hint="Unique identifier. Generate one if you do not have an S1000D code yet.">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input min-w-0 flex-1 font-mono"
              placeholder="DMC-040A-K3P1Q"
              value={form.dmc}
              onChange={(e) => set('dmc', e.target.value)}
            />
            <button
              type="button"
              className="btn-ghost shrink-0 px-3 text-xs"
              onClick={() => set('dmc', suggestDmc(settings.authoring.dmcPrefix, form.type))}
            >
              Generate
            </button>
          </div>
        </Field>
        <Field label="Title *">
          <input
            className="input"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Type">
            <select
              className="input"
              value={form.type}
              onChange={(e) => {
                const type = e.target.value;
                set('type', type);
                if (!templateTouched.current && settings.authoring.seedTemplate) {
                  setTemplateId(templateForType(type).id);
                }
              }}
            >
              {moduleTypes.map((t) => (
                <option key={t} value={t}>
                  {typeMeta[t as keyof typeof typeMeta]?.label ?? t}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Starting content" hint={selectedTemplate.description}>
          <select
            className="input"
            value={templateId}
            onChange={(e) => {
              templateTouched.current = true;
              setTemplateId(e.target.value);
            }}
          >
            {CONTENT_TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Parent section" hint="Leave empty for a top-level entry">
          <select
            className="input"
            value={form.parentId}
            onChange={(e) => set('parentId', e.target.value)}
          >
            <option value="">— Top level —</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        {error && <div className="text-sm text-rose-400">{error}</div>}

        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={!form.dmc.trim() || !form.title.trim() || create.isPending}
            onClick={() => {
              setError('');
              create.mutate();
            }}
          >
            {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create
          </button>
        </div>
      </div>
    </Modal>
  );
}

function AnnotationsPanel({
  dataModuleId,
  onClose,
}: {
  dataModuleId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const { data } = useQuery({
    queryKey: ['annotations', dataModuleId],
    queryFn: async () =>
      (await api.get('/annotations', { params: { dataModuleId } })).data as any[],
  });

  const add = useMutation({
    mutationFn: async () => api.post('/annotations', { dataModuleId, text }),
    onSuccess: () => {
      setText('');
      qc.invalidateQueries({ queryKey: ['annotations', dataModuleId] });
      qc.invalidateQueries({ queryKey: ['dm', dataModuleId] });
    },
  });

  return (
    <div className="no-print absolute inset-y-0 right-0 z-30 flex h-full w-[min(20rem,100%)] min-h-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-xl lg:static lg:z-auto lg:w-80 lg:shrink-0 lg:shadow-none">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">Annotations</h3>
        <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title="Close">
          ✕
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {data?.map((a) => (
          <div key={a.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{a.text}</div>
            <div className="mt-1.5 text-xs text-slate-500">
              {a.user?.fullName}
              {a.createdAt && (
                <span>
                  {' '}
                  · {new Date(a.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              )}
            </div>
          </div>
        ))}
        {!data?.length && (
          <div className="py-8 text-center text-xs text-slate-500">No annotations yet</div>
        )}
      </div>
      <div className="border-t border-white/5 p-3">
        <textarea
          className="input mb-2 h-20 resize-none"
          placeholder="Add a note…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          className="btn-primary w-full"
          disabled={!text.trim() || add.isPending}
          onClick={() => add.mutate()}
        >
          Add annotation
        </button>
      </div>
    </div>
  );
}
