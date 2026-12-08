import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search as SearchIcon,
  LayoutDashboard,
  Library,
  Package,
  Image,
  Bookmark,
  CornerDownLeft,
} from 'lucide-react';
import { api, SearchResult } from '../lib/api';
import { TypeIcon } from '../lib/ui';
import { useAppConfig } from '../lib/config';
import { useAuth } from '../lib/auth';
import { AppSettings } from '../lib/settings';

const pages: {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  feature?: keyof AppSettings['features'];
}[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'Publications', to: '/publications', icon: Library },
  { label: 'Parts Catalog', to: '/parts', icon: Package, feature: 'parts' },
  { label: 'Media Library', to: '/media', icon: Image, feature: 'media' },
  { label: 'Bookmarks', to: '/bookmarks', icon: Bookmark, feature: 'bookmarks' },
];

export function CommandPalette() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const { features, authoring } = useAppConfig();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('cmdk:open', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('cmdk:open', onOpen);
    };
  }, []);

  const { data } = useQuery({
    queryKey: ['cmdk-search', q],
    queryFn: async () => (await api.get<SearchResult>('/search', { params: { q } })).data,
    enabled: open && features.search && q.trim().length > 1,
  });

  const go = (to: string) => {
    setOpen(false);
    setQ('');
    navigate(to);
  };

  if (!open) return null;

  const filteredPages = [
    ...pages,
    ...(hasRole('ADMIN')
      ? [
          { label: 'Administration — Users', to: '/admin/users', icon: LayoutDashboard },
          { label: 'Administration — Audit log', to: '/admin/audit', icon: LayoutDashboard },
          { label: 'Administration — Library', to: '/admin/library', icon: Library },
          { label: 'Administration — Customization', to: '/admin/settings', icon: LayoutDashboard },
        ]
      : []),
  ]
    .filter((page) => !page.feature || features[page.feature])
    .filter((p) => p.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="card mt-[12vh] w-full max-w-xl overflow-hidden p-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/5 px-4 py-3">
          <SearchIcon className="h-5 w-5 text-slate-500" />
          <input
            autoFocus
            className="flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            placeholder="Search content or jump to a page…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <kbd className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">ESC</kbd>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-2">
          {filteredPages.length > 0 && (
            <div className="mb-1">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Navigate
              </div>
              {filteredPages.map((p) => (
                <button
                  key={p.to}
                  onClick={() => go(p.to)}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-sm text-slate-300 hover:bg-white/5"
                >
                  <p.icon className="h-4 w-4 text-slate-500" />
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {data && data.results.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Content ({data.count})
              </div>
              {data.results.map((r) => (
                <button
                  key={r.id}
                  onClick={() => go(`/publications/${r.publication.id}/dm/${r.id}`)}
                  className="flex w-full items-start gap-3 rounded-md px-2 py-2 text-left hover:bg-white/5"
                >
                  <TypeIcon type={r.type} className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-slate-200">{r.title}</div>
                    {authoring.showModuleCodes && (
                      <div className="truncate font-mono text-xs text-slate-500">{r.dmc}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {q.trim().length > 1 && data && data.results.length === 0 && filteredPages.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500">No results</div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/5 px-4 py-2 text-[10px] text-slate-500">
          <span className="flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" /> to open
          </span>
          <span>
            <kbd className="rounded bg-white/5 px-1 py-0.5">Ctrl</kbd> +{' '}
            <kbd className="rounded bg-white/5 px-1 py-0.5">K</kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
