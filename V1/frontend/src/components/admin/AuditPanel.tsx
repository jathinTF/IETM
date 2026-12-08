import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { api } from '../../lib/api';

interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: { path?: string; summary?: Record<string, string>; identifier?: string } | null;
  createdAt: string;
  user?: { fullName: string; email?: string } | null;
}

const actions = ['', 'LOGIN', 'LOGIN_FAILED', 'CREATE', 'UPDATE', 'DELETE', 'REVISE'];

const entityLabel: Record<string, string> = {
  users: 'User',
  publications: 'Publication',
  'data-modules': 'Data module',
  settings: 'Settings',
  media: 'Media',
  auth: 'Sign-in',
  glossary: 'Glossary',
  faults: 'Fault chart',
  ipc: 'Parts figure',
  annotations: 'Annotation',
  bookmarks: 'Bookmark',
};

function detail(entry: AuditEntry) {
  const summary = entry.metadata?.summary;
  if (summary && Object.keys(summary).length) {
    return Object.entries(summary)
      .map(([key, value]) => `${key}: ${value}`)
      .join(' · ');
  }
  if (entry.metadata?.identifier) return entry.metadata.identifier;
  return entry.metadata?.path || entry.entityId || '—';
}

export function AuditPanel() {
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit', q, action],
    queryFn: async () =>
      (
        await api.get<AuditEntry[]>('/dashboard/audit', {
          params: { ...(q.trim() ? { q: q.trim() } : {}), ...(action ? { action } : {}) },
        })
      ).data,
  });

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          className="input max-w-xs"
          placeholder="Search user, action, or record"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="input w-auto" value={action} onChange={(e) => setAction(e.target.value)}>
          {actions.map((item) => (
            <option key={item || 'all'} value={item}>
              {item || 'All actions'}
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Time</th>
              <th className="px-4 py-3 text-left">User</th>
              <th className="px-4 py-3 text-left">Action</th>
              <th className="px-4 py-3 text-left">Record</th>
              <th className="px-4 py-3 text-left">Detail</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Loading the audit log…
                </td>
              </tr>
            )}
            {data?.map((entry) => (
              <Fragment key={entry.id}>
                <tr
                  className="cursor-pointer border-t border-white/5 hover:bg-white/5"
                  onClick={() => setOpenId((current) => (current === entry.id ? null : entry.id))}
                >
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-slate-300">{entry.user?.fullName ?? 'Unknown'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={clsx(
                        'badge',
                        entry.action === 'DELETE' || entry.action === 'LOGIN_FAILED'
                          ? 'bg-rose-500/15 text-rose-300'
                          : entry.action === 'LOGIN'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-sky-500/15 text-sky-300',
                      )}
                    >
                      {entry.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{entityLabel[entry.entity] ?? entry.entity}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">{detail(entry)}</td>
                </tr>
                {openId === entry.id && (
                  <tr className="border-t border-white/5">
                    <td colSpan={5} className="px-4 py-3">
                      <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs text-slate-600">
                        {JSON.stringify(
                          { entityId: entry.entityId, path: entry.metadata?.path, summary: entry.metadata?.summary },
                          null,
                          2,
                        )}
                      </pre>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!isLoading && !data?.length && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  No audit entries yet. Sign-ins and later changes appear here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
