import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck } from 'lucide-react';
import { api, ApprovalQueue } from '../lib/api';
import { ApprovalActions } from '../components/ApprovalActions';
import { useAuth } from '../lib/auth';

export function ApprovalsPage() {
  const { hasRole } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['approvals', 'queue'],
    queryFn: async () => (await api.get<ApprovalQueue>('/approvals/queue')).data,
  });

  const publications = data?.publications ?? [];
  const modules = data?.modules ?? [];
  const empty = !isLoading && !publications.length && !modules.length;

  return (
    <div className="mx-auto max-w-5xl px-8 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Approvals</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          An author submits each data module. A reviewer approves or returns it. When every module is approved, the author submits the publication.
          A reviewer approves the publication, and an administrator publishes it. Viewers see only published issues.
        </p>
      </div>

      {isLoading && <div className="py-16 text-center text-slate-500">Loading…</div>}

      {empty && (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <ClipboardCheck className="mb-3 h-8 w-8 text-slate-500" />
          <p className="text-sm text-slate-300">Nothing is waiting for a decision.</p>
          {hasRole('AUTHOR', 'ADMIN') && (
            <Link to="/publications" className="mt-3 text-sm text-[var(--color-brand-600)] hover:underline">
              Open a draft publication
            </Link>
          )}
        </div>
      )}

      {publications.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Publications</h2>
          <div className="space-y-3">
            {publications.map((item) => (
              <div key={item.id} className="card p-4">
                <Link to={`/publications/${item.id}`} className="text-base font-semibold text-slate-900 hover:underline">
                  {item.title}
                </Link>
                <div className="mt-0.5 font-mono text-xs text-slate-500">{item.code}</div>
                <div className="mt-3">
                  <ApprovalActions target="publication" id={item.id} status={item.status} publicationId={item.id} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {modules.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Data modules</h2>
          <div className="space-y-3">
            {modules.map((item) => (
              <div key={item.id} className="card p-4">
                <Link
                  to={`/publications/${item.publication?.id}/dm/${item.id}`}
                  className="text-base font-semibold text-slate-900 hover:underline"
                >
                  {item.title}
                </Link>
                <div className="mt-0.5 text-xs text-slate-500">
                  <span className="font-mono">{item.dmc}</span>
                  {item.publication && <span> · {item.publication.title}</span>}
                </div>
                <div className="mt-3">
                  <ApprovalActions
                    target="module"
                    id={item.id}
                    status={item.status}
                    publicationId={item.publication?.id}
                    publicationStatus={item.publication?.status}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
