import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  HelpCircle,
  Activity,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  ChevronRight,
} from 'lucide-react';
import { api, Fault, FaultStep } from '../lib/api';
import { assetUrl } from '../lib/public-url';

const kindMeta = {
  QUESTION: { icon: HelpCircle, cls: 'text-sky-400', ring: 'border-sky-500/30 bg-sky-500/5' },
  ACTION: { icon: Activity, cls: 'text-violet-400', ring: 'border-violet-500/30 bg-violet-500/5' },
  CAUSE: { icon: AlertTriangle, cls: 'text-amber-400', ring: 'border-amber-500/30 bg-amber-500/5' },
  END: { icon: CheckCircle2, cls: 'text-emerald-400', ring: 'border-emerald-500/30 bg-emerald-500/5' },
};

export function FaultIsolation({ faultId }: { faultId: string }) {
  const { data: fault, isLoading } = useQuery({
    queryKey: ['fault', faultId],
    queryFn: async () => (await api.get<Fault>(`/faults/${faultId}`)).data,
  });

  const stepMap = useMemo(() => {
    const m = new Map<string, FaultStep>();
    fault?.steps.forEach((s) => m.set(s.id, s));
    return m;
  }, [fault]);

  const [currentId, setCurrentId] = useState<string | null>(null);
  const [history, setHistory] = useState<{ stepId: string; choice: string }[]>([]);

  if (isLoading) return <div className="py-8 text-center text-slate-500">Loading procedure…</div>;
  if (!fault) return null;

  const activeId = currentId ?? fault.startStepId ?? fault.steps[0]?.id;
  const step = activeId ? stepMap.get(activeId) : undefined;

  const choose = (toId: string, label: string) => {
    setHistory((h) => [...h, { stepId: activeId!, choice: label }]);
    setCurrentId(toId);
  };

  const restart = () => {
    setHistory([]);
    setCurrentId(null);
  };

  if (!step) return null;
  const meta = kindMeta[step.kind];
  const Icon = meta.icon;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[var(--color-ink-850)] px-4 py-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--color-brand-400)]">
            Interactive Fault Isolation
          </div>
          <div className="text-sm font-semibold text-white">{fault.title}</div>
        </div>
        <button onClick={restart} className="btn-ghost text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>
      </div>

      {history.length > 0 && (
        <div className="space-y-1.5">
          {history.map((h, i) => {
            const s = stepMap.get(h.stepId);
            return (
              <div key={i} className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate">{s?.text}</span>
                <ChevronRight className="h-3 w-3 shrink-0" />
                <span className="rounded bg-white/5 px-1.5 py-0.5 font-medium text-slate-300">
                  {h.choice}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className={`rounded-xl border p-5 ${meta.ring}`}>
        <div className="flex items-start gap-3">
          <Icon className={`mt-0.5 h-6 w-6 shrink-0 ${meta.cls}`} />
          <div className="flex-1">
            <div className={`text-xs font-bold uppercase tracking-wide ${meta.cls}`}>
              {step.kind}
            </div>
            <div className="mt-1 text-lg font-medium text-white">{step.text}</div>
            {step.detail && <p className="mt-2 text-sm text-slate-400">{step.detail}</p>}
            {step.media && (
              <img
                src={assetUrl(step.media.url)}
                alt={step.media.altText ?? ''}
                className="mt-3 rounded-lg border border-white/10"
              />
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {step.transitionsFrom.map((t) => (
            <button
              key={t.id}
              onClick={() => choose(t.toId, t.label)}
              className="btn-primary"
            >
              {t.label}
            </button>
          ))}
          {step.transitionsFrom.length === 0 && (
            <div className="flex items-center gap-2 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              End of procedure
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
