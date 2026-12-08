import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import clsx from 'clsx';
import { api, apiMessage, ApprovalEvent, Role } from '../lib/api';
import { statusColor, statusLabel } from '../lib/ui';
import { useAuth } from '../lib/auth';

type Target = 'publication' | 'module';
type ActionName = 'submit' | 'withdraw' | 'approve' | 'return' | 'publish' | 'archive' | 'reopen';

const ACTION_LABEL: Record<ActionName, string> = {
  submit: 'Submit for review',
  withdraw: 'Withdraw',
  approve: 'Approve',
  return: 'Return for changes',
  publish: 'Publish',
  archive: 'Archive',
  reopen: 'Reopen for editing',
};

const HISTORY_LABEL: Record<string, string> = {
  SUBMIT: 'Submitted for review',
  WITHDRAW: 'Withdrawn',
  APPROVE: 'Approved',
  RETURN: 'Returned for changes',
  PUBLISH: 'Published',
  ARCHIVE: 'Archived',
  REOPEN: 'Reopened for editing',
};

function actionsFor(
  target: Target,
  status: string,
  role: Role,
  publicationStatus?: string,
  moduleType?: string,
): ActionName[] {
  if (target === 'module' && (moduleType === 'CONTAINER' || (publicationStatus && publicationStatus !== 'DRAFT'))) {
    return [];
  }
  const author = role === 'ADMIN' || role === 'AUTHOR';
  const reviewer = role === 'ADMIN' || role === 'REVIEWER';
  const actions: ActionName[] = [];
  if (status === 'DRAFT' && author) actions.push('submit');
  if (status === 'IN_REVIEW' && author) actions.push('withdraw');
  if (status === 'IN_REVIEW' && reviewer) actions.push('approve', 'return');
  if (target === 'module' && status === 'APPROVED' && author) actions.push('reopen');
  if (target === 'publication' && status === 'APPROVED' && role === 'ADMIN') actions.push('publish');
  if (target === 'publication' && status === 'PUBLISHED' && role === 'ADMIN') actions.push('archive');
  return actions;
}

export function ApprovalActions({
  target,
  id,
  status,
  publicationId,
  publicationStatus,
  moduleType,
}: {
  target: Target;
  id: string;
  status: string;
  publicationId?: string;
  publicationStatus?: string;
  moduleType?: string;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const role = user?.role;
  const actions = role ? actionsFor(target, status, role, publicationStatus, moduleType) : [];
  const needsComment = actions.includes('approve') || actions.includes('return');

  const history = useQuery({
    queryKey: ['approvals', target, id],
    enabled: showHistory,
    queryFn: async () =>
      (await api.get<ApprovalEvent[]>(`/approvals/${target === 'publication' ? 'publications' : 'modules'}/${id}`)).data,
  });

  const decide = useMutation({
    mutationFn: async (action: ActionName) =>
      (
        await api.post(`/approvals/${target === 'publication' ? 'publications' : 'modules'}/${id}`, {
          action,
          comment: comment.trim() || undefined,
        })
      ).data,
    onSuccess: () => {
      setComment('');
      setError('');
      setShowHistory(false);
      qc.invalidateQueries({ queryKey: ['approvals'] });
      qc.invalidateQueries({ queryKey: ['publications'] });
      if (publicationId) {
        qc.invalidateQueries({ queryKey: ['publication', publicationId] });
        qc.invalidateQueries({ queryKey: ['toc', publicationId] });
      }
      qc.invalidateQueries({ queryKey: ['dm'] });
    },
    onError: (err) => setError(apiMessage(err, 'The approval step could not be saved')),
  });

  if (!role || role === 'VIEWER') return null;

  const run = (action: ActionName) => {
    if (action === 'return' && comment.trim().length < 3) {
      setError('Explain what must be changed before returning this for revision.');
      return;
    }
    setError('');
    decide.mutate(action);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={clsx('badge', statusColor[status])}>{statusLabel[status] ?? status}</span>
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            disabled={decide.isPending}
            onClick={() => run(action)}
            className={clsx(
              action === 'submit' || action === 'approve' || action === 'publish' ? 'btn-primary' : 'btn-ghost',
              'px-2.5 py-1 text-xs',
            )}
          >
            {decide.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : ACTION_LABEL[action]}
          </button>
        ))}
        <button type="button" className="btn-ghost px-2.5 py-1 text-xs" onClick={() => setShowHistory((open) => !open)}>
          History
        </button>
      </div>
      {needsComment && (
        <textarea
          className="input h-16 resize-none text-sm"
          placeholder={actions.includes('return') ? 'Comment required when you return this for changes' : 'Optional review comment'}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      )}
      {status === 'DRAFT' && target === 'publication' && actions.includes('submit') && (
        <p className="text-xs text-slate-500">
          Submit each data module and wait for approval, then submit this publication. An administrator publishes it after the reviewer approves.
        </p>
      )}
      {status === 'DRAFT' && target === 'publication' && role === 'REVIEWER' && (
        <p className="text-xs text-slate-500">This publication is a draft. Review the data modules that have been submitted.</p>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}
      {showHistory && (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          {history.isLoading && <p className="text-xs text-slate-500">Loading history…</p>}
          {history.data?.map((event) => (
            <div key={event.id} className="text-xs text-slate-600">
              <span className="font-medium text-slate-800">{HISTORY_LABEL[event.action] ?? event.action}</span>
              {event.user?.fullName ? ` by ${event.user.fullName}` : ''}
              <span className="text-slate-400"> · {new Date(event.createdAt).toLocaleString()}</span>
              {event.metadata?.comment && <p className="mt-0.5 text-slate-700">{event.metadata.comment}</p>}
            </div>
          ))}
          {history.data && !history.data.length && <p className="text-xs text-slate-500">No approval decisions yet.</p>}
        </div>
      )}
    </div>
  );
}
