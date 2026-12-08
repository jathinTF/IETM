import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, FileStack, ChevronRight, ShieldAlert, Plus, Pencil, GitBranch, Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { api, Publication } from '../lib/api';
import { statusColor, statusLabel } from '../lib/ui';
import { useAuth } from '../lib/auth';
import { PublicationFormModal, publicationCanRevise, publicationIsEditable } from '../components/PublicationFormModal';

export function PublicationsPage() {
  const { hasRole } = useAuth();
  const canAuthor = hasRole('ADMIN', 'AUTHOR');
  const isViewer = hasRole('VIEWER') && !canAuthor && !hasRole('REVIEWER');
  const navigate = useNavigate();
  const qc = useQueryClient();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Publication | null>(null);
  const [revisingId, setRevisingId] = useState<string | null>(null);

  const revise = useMutation({
    mutationFn: async (publication: Publication) =>
      (await api.post<Publication>(`/publications/${publication.id}/revise`)).data,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['publications'] });
      setRevisingId(null);
      navigate(`/publications/${created.id}`);
    },
    onError: () => setRevisingId(null),
  });

  useEffect(() => {
    if ((location.state as { create?: boolean } | null)?.create && canAuthor) {
      setShowCreate(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [canAuthor, location.pathname, location.state, navigate]);

  const { data, isLoading } = useQuery({
    queryKey: ['publications', search, status],
    queryFn: async () =>
      (
        await api.get<Publication[]>('/publications', {
          params: { search: search || undefined, status: status || undefined },
        })
      ).data,
  });

  const statuses = [
    { value: '', label: 'All' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'IN_REVIEW', label: 'In review' },
    { value: 'APPROVED', label: 'Approved' },
    { value: 'PUBLISHED', label: 'Published' },
    { value: 'ARCHIVED', label: 'Archived' },
  ].filter((item) => !isViewer || item.value === '' || item.value === 'PUBLISHED');

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Publications</h1>
          <p className="mt-1 text-sm text-slate-400">Browse your technical manual library</p>
        </div>
        {canAuthor && (
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />
            New Publication
          </button>
        )}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            className="input pl-9"
            placeholder="Search publications…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {statuses.map((item) => (
            <button
              key={item.value || 'all'}
              type="button"
              onClick={() => setStatus(item.value)}
              className={clsx(
                'rounded-full px-3 py-1 text-xs font-medium',
                status === item.value
                  ? 'bg-[var(--color-brand-600)] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-slate-500">Loading…</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.map((p) => (
            <Link
              key={p.id}
              to={`/publications/${p.id}`}
              className="card group flex flex-col p-5 transition-colors hover:border-[var(--color-brand-500)]/40"
            >
              <div className="flex items-start justify-between gap-2">
                <span className={clsx('badge', statusColor[p.status])}>{statusLabel[p.status] ?? p.status}</span>
                <span className="flex items-center gap-1">
                  {canAuthor && publicationIsEditable(p.status) && (
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      title="Edit publication"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setEditing(p);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}
                  {canAuthor && publicationCanRevise(p.status) && (
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      title="Open the next issue as a draft"
                      disabled={revisingId === p.id}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        const ok = confirm(
                          `Issue ${p.issueNumber} stays published. A new draft issue will be opened so you can revise it.`,
                        );
                        if (!ok) return;
                        setRevisingId(p.id);
                        revise.mutate(p);
                      }}
                    >
                      {revisingId === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <GitBranch className="h-3.5 w-3.5" />
                      )}
                      Revise
                    </button>
                  )}
                  <ChevronRight className="h-5 w-5 text-slate-600 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-white">{p.title}</h3>
              <div className="mt-1 font-mono text-xs text-slate-500">{p.code}</div>
              {p.description && (
                <p className="mt-2 line-clamp-2 text-sm text-slate-400">{p.description}</p>
              )}
              <div className="mt-4 flex items-center gap-4 border-t border-white/5 pt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <FileStack className="h-3.5 w-3.5" />
                  {p._count?.dataModules ?? 0} modules
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {p.security}
                </span>
                <span className="ml-auto">Issue {p.issueNumber}</span>
              </div>
            </Link>
          ))}
          {!data?.length && (
            <div className="col-span-full py-16 text-center text-slate-500">
              No publications match this filter
            </div>
          )}
        </div>
      )}

      <PublicationFormModal open={showCreate} onClose={() => setShowCreate(false)} />
      <PublicationFormModal open={Boolean(editing)} publication={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
