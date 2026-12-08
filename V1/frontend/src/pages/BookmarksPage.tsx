import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bookmark } from 'lucide-react';
import { api } from '../lib/api';
import { TypeIcon } from '../lib/ui';

interface BookmarkRow {
  id: string;
  label?: string;
  dataModule: {
    id: string;
    dmc: string;
    title: string;
    type: any;
    publicationId: string;
  };
}

export function BookmarksPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['bookmarks'],
    queryFn: async () => (await api.get<BookmarkRow[]>('/bookmarks')).data,
  });

  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <div className="flex items-center gap-2">
        <Bookmark className="h-6 w-6 text-[var(--color-brand-400)]" />
        <h1 className="text-2xl font-bold text-white">Bookmarks</h1>
      </div>
      <p className="mt-1 text-sm text-slate-400">Your saved data modules</p>

      <div className="mt-6 space-y-2">
        {isLoading ? (
          <div className="text-sm text-slate-500">Loading…</div>
        ) : (
          data?.map((b) => (
            <button
              key={b.id}
              onClick={() =>
                navigate(`/publications/${b.dataModule.publicationId}/dm/${b.dataModule.id}`)
              }
              className="card flex w-full items-center gap-3 p-4 text-left hover:border-[var(--color-brand-500)]/40"
            >
              <TypeIcon type={b.dataModule.type} className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-white">{b.dataModule.title}</div>
                <div className="font-mono text-xs text-slate-500">{b.dataModule.dmc}</div>
              </div>
            </button>
          ))
        )}
        {!isLoading && !data?.length && (
          <div className="py-16 text-center text-sm text-slate-500">
            No bookmarks yet. Open a data module and click the bookmark icon to save it.
          </div>
        )}
      </div>
    </div>
  );
}
