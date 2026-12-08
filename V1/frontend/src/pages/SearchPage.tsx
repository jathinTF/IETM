import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon } from 'lucide-react';
import clsx from 'clsx';
import { api, SearchResult } from '../lib/api';
import { TypeIcon, typeMeta } from '../lib/ui';

const types = ['', 'DESCRIPTIVE', 'PROCEDURAL', 'FAULT', 'IPC'];

export function SearchPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') ?? '';
  const urlType = params.get('type') ?? '';
  const [q, setQ] = useState(urlQ);
  const [submitted, setSubmitted] = useState(urlQ);
  const [type, setType] = useState(urlType);

  useEffect(() => {
    setQ(urlQ);
    setSubmitted(urlQ);
  }, [urlQ]);

  useEffect(() => {
    setType(urlType);
  }, [urlType]);

  const { data, isFetching } = useQuery({
    queryKey: ['search', submitted, type],
    queryFn: async () =>
      (
        await api.get<SearchResult>('/search', {
          params: { q: submitted, type: type || undefined },
        })
      ).data,
    enabled: submitted.length > 0,
  });

  const openResult = async (publicationId: string, dmId: string) => {
    navigate(`/publications/${publicationId}/dm/${dmId}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-8 py-8">
      <h1 className="text-2xl font-bold text-white">Search</h1>
      <p className="mt-1 text-sm text-slate-400">Full-text search across all technical content</p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const query = q.trim();
          setSubmitted(query);
          const next = new URLSearchParams(params);
          if (query) next.set('q', query);
          else next.delete('q');
          setParams(next, { replace: true });
        }}
        className="mt-5"
      >
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            className="input py-3 pl-11 text-base"
            placeholder="Search procedures, descriptions, parts…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {types.map((t) => (
            <button
              key={t || 'all'}
              type="button"
              onClick={() => {
                setType(t);
                const next = new URLSearchParams(params);
                if (t) next.set('type', t);
                else next.delete('type');
                setParams(next, { replace: true });
              }}
              className={clsx(
                'rounded-full px-3 py-1 text-xs font-medium',
                type === t
                  ? 'bg-[var(--color-brand-600)] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              {t ? typeMeta[t as keyof typeof typeMeta].label : 'All'}
            </button>
          ))}
        </div>
      </form>

      <div className="mt-6">
        {!submitted && (
          <p className="text-sm text-slate-500">
            Type a word to search
            {type ? ` ${typeMeta[type as keyof typeof typeMeta].label.toLowerCase()} modules` : ' the library'}.
          </p>
        )}
        {isFetching && <div className="text-sm text-slate-500">Searching…</div>}
        {data && (
          <div className="mb-3 text-xs text-slate-500">
            {data.count} result{data.count !== 1 && 's'} for “{data.query}”
          </div>
        )}
        <div className="space-y-2">
          {data?.results.map((r) => (
            <button
              key={r.id}
              onClick={() => openResult(r.publication.id, r.id)}
              className="card flex w-full gap-3 p-4 text-left transition-colors hover:border-[var(--color-brand-500)]/40"
            >
              <TypeIcon type={r.type} className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium text-white">{r.title}</div>
                <div className="font-mono text-xs text-slate-500">{r.dmc}</div>
                {r.snippet && (
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{r.snippet}</p>
                )}
                <div className="mt-1.5 text-xs text-slate-600">{r.publication.title}</div>
              </div>
            </button>
          ))}
          {data && data.count === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">No matches found</div>
          )}
        </div>
      </div>
    </div>
  );
}
