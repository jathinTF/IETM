import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { api, apiMessage, Publication } from '../../lib/api';
import { statusColor } from '../../lib/ui';

export function LibraryPanel() {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['publications'],
    queryFn: async () => (await api.get<Publication[]>('/publications')).data,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/publications/${id}`),
    onSuccess: () => {
      setError('');
      qc.invalidateQueries({ queryKey: ['publications'] });
      qc.invalidateQueries({ queryKey: ['audit'] });
    },
    onError: (e) => setError(apiMessage(e, 'Could not remove the publication')),
  });

  return (
    <div className="mt-5 space-y-4">
      <p className="text-sm text-slate-500">
        Removing a publication deletes its modules, glossary, and fault charts. A published issue
        stays available until you remove it or open a new draft with Revise.
      </p>
      {error && <div className="text-sm text-rose-400">{error}</div>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Publication</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Issue</th>
              <th className="px-4 py-3 text-left">Modules</th>
              <th className="px-4 py-3 text-left">Created by</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  Loading the library…
                </td>
              </tr>
            )}
            {data?.map((publication) => (
              <tr key={publication.id} className="border-t border-white/5">
                <td className="px-4 py-3">
                  <Link to={`/publications/${publication.id}`} className="font-medium text-slate-200 hover:underline">
                    {publication.title}
                  </Link>
                  <div className="font-mono text-xs text-slate-500">{publication.code}</div>
                </td>
                <td className="px-4 py-3">
                  <span className={clsx('badge', statusColor[publication.status])}>{publication.status}</span>
                </td>
                <td className="px-4 py-3 text-slate-500">{publication.issueNumber}</td>
                <td className="px-4 py-3 text-slate-500">{publication._count?.dataModules ?? 0}</td>
                <td className="px-4 py-3 text-slate-500">{publication.createdBy?.fullName ?? '—'}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    className="btn-ghost px-2 py-1 text-rose-300"
                    title="Remove publication"
                    onClick={() => {
                      if (
                        confirm(
                          `Remove “${publication.title}” issue ${publication.issueNumber}? Its modules are deleted with it.`,
                        )
                      ) {
                        remove.mutate(publication.id);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!isLoading && !data?.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No publications yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
