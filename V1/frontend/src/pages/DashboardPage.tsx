import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Library,
  FileStack,
  Package,
  Wrench,
  Image as ImageIcon,
  ArrowUpRight,
  RefreshCw,
  Search,
  Plus,
  Bookmark,
  Clock,
} from 'lucide-react';
import clsx from 'clsx';
import { api, ApprovalQueue, DashboardStats } from '../lib/api';
import { TypeIcon, typeMeta } from '../lib/ui';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/config';

const cards = [
  { key: 'publications', label: 'Publications', icon: Library, color: '#0369a1', to: '/publications' },
  { key: 'dataModules', label: 'Data Modules', icon: FileStack, color: '#047857', to: '/publications' },
  { key: 'parts', label: 'Parts', icon: Package, color: '#6d28d9', to: '/parts' },
  { key: 'faults', label: 'Fault Procedures', icon: Wrench, color: '#b45309', to: '/search?type=FAULT' },
  { key: 'media', label: 'Media Assets', icon: ImageIcon, color: '#be123c', to: '/media' },
] as const;

const statusHex: Record<string, string> = {
  DRAFT: '#94a3b8',
  IN_REVIEW: '#fbbf24',
  APPROVED: '#38bdf8',
  PUBLISHED: '#34d399',
  ARCHIVED: '#a1a1aa',
};

const typeHex: Record<string, string> = {
  DESCRIPTIVE: '#0369a1',
  PROCEDURAL: '#047857',
  FAULT: '#b45309',
  IPC: '#6d28d9',
  WIRING: '#c2410c',
  PROCESS: '#0e7490',
  CHECKLIST: '#0f766e',
  CONTAINER: '#475569',
};

function useCountUp(target: number, duration = 900) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return val;
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const { features, authoring } = useAppConfig();
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => (await api.get<DashboardStats>('/dashboard/stats')).data,
  });
  const staff = hasRole('ADMIN', 'AUTHOR', 'REVIEWER');
  const queue = useQuery({
    queryKey: ['approvals', 'queue'],
    enabled: staff,
    queryFn: async () => (await api.get<ApprovalQueue>('/approvals/queue')).data,
  });
  const waiting = (queue.data?.publications.length ?? 0) + (queue.data?.modules.length ?? 0);

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {greeting()}, {user?.fullName?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Overview of your interactive technical documentation library
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
          title="Refresh"
        >
          <RefreshCw className={clsx('h-3.5 w-3.5', isFetching && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {staff && waiting > 0 && (
        <Link
          to="/approvals"
          className="mb-6 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span>
            {waiting} item{waiting === 1 ? '' : 's'} waiting in the approval process
          </span>
          <span className="font-medium">Open approvals</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        {cards
          .filter((card) => {
            if (card.key === 'parts') return features.parts;
            if (card.key === 'media') return features.media;
            return true;
          })
          .map((c) => (
          <StatCard
            key={c.key}
            to={c.key === 'faults' && !features.search ? '/publications' : c.to}
            label={c.label}
            color={c.color}
            icon={c.icon}
            value={(data?.counts as any)?.[c.key] ?? 0}
            loading={isLoading}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Recently updated */}
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Clock className="h-4 w-4 text-[var(--color-brand-400)]" />
              Recently updated
            </h2>
            <Link to="/publications" className="text-xs text-[var(--color-brand-400)] hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-1">
            {data?.recent?.map((m) => (
              <Link
                key={m.id}
                to={`/publications/${m.publication.id}/dm/${m.id}`}
                className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/5"
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
                  style={{ backgroundColor: `${typeHex[m.type] ?? '#94a3b8'}22` }}
                >
                  <TypeIcon type={m.type} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-200">{m.title}</div>
                  <div className="flex items-center gap-2 truncate text-xs text-slate-500">
                    {authoring.showModuleCodes && <span className="font-mono">{m.dmc}</span>}
                    {authoring.showModuleCodes && <span>·</span>}
                    <span>{typeMeta[m.type]?.label}</span>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-slate-500">{relativeTime(m.updatedAt)}</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ))}
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-2 py-2">
                  <div className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-white/5" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-2/3 animate-pulse rounded bg-white/5" />
                    <div className="h-2.5 w-1/3 animate-pulse rounded bg-white/5" />
                  </div>
                </div>
              ))}
            {!isLoading && !data?.recent?.length && (
              <div className="py-8 text-center text-sm text-slate-500">No content yet</div>
            )}
          </div>
        </div>

        {/* Publications by status — interactive donut */}
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-white">Publications by status</h2>
          <StatusDonut
            data={(data?.publicationsByStatus ?? []).map((s) => ({
              label: s.status,
              count: s.count,
              color: statusHex[s.status] ?? '#94a3b8',
            }))}
            total={data?.counts.publications ?? 0}
          />
        </div>
      </div>

      {/* Modules by type — interactive bars */}
      <div className="card mt-6 p-5">
        <h2 className="mb-4 text-sm font-semibold text-white">Modules by type</h2>
        <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {data?.modulesByType
            ?.slice()
            .sort((a, b) => b.count - a.count)
            .map((t) => {
              const meta = typeMeta[t.type as keyof typeof typeMeta];
              const total = data.counts.dataModules || 1;
              const pct = Math.round((t.count / total) * 100);
              const color = typeHex[t.type] ?? '#94a3b8';
              return (
                <div key={t.type} className="group">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      {meta?.label ?? t.type}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {t.count}
                      <span className="ml-1 text-slate-600 opacity-0 transition-opacity group-hover:opacity-100">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          {!isLoading && !data?.modulesByType?.length && (
            <div className="py-6 text-center text-sm text-slate-500">No modules yet</div>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-white">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {hasRole('ADMIN', 'AUTHOR') && (
            <QuickAction
              to="/publications"
              state={{ create: true }}
              icon={Plus}
              label="New publication"
              color="#0369a1"
            />
          )}
          {features.search && (
            <QuickAction to="/search" icon={Search} label="Search content" color="#047857" />
          )}
          {features.media && (
            <QuickAction to="/media" icon={ImageIcon} label="Media library" color="#be123c" />
          )}
          {features.parts && (
            <QuickAction to="/parts" icon={Package} label="Parts catalog" color="#6d28d9" />
          )}
          {features.bookmarks && (
            <QuickAction to="/bookmarks" icon={Bookmark} label="My bookmarks" color="#b45309" />
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  to,
  label,
  color,
  icon: Icon,
  value,
  loading,
}: {
  to: string;
  label: string;
  color: string;
  icon: typeof Library;
  value: number;
  loading: boolean;
}) {
  const display = useCountUp(value);
  return (
    <Link
      to={to}
      className="group card relative overflow-hidden p-4 transition-colors hover:border-[var(--color-brand-500)]/30"
    >
      <span
        className="grid h-9 w-9 place-items-center rounded-lg"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon className="h-5 w-5" style={{ color }} />
      </span>
      <div className="mt-3 text-2xl font-bold tabular-nums text-white">
        {loading ? '—' : display}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </Link>
  );
}

function StatusDonut({
  data,
  total,
}: {
  data: { label: string; count: number; color: string }[];
  total: number;
}) {
  const [active, setActive] = useState<string | null>(null);
  const radius = 54;
  const stroke = 18;
  const C = 2 * Math.PI * radius;
  let offset = 0;

  if (!data.length) {
    return <div className="py-8 text-center text-sm text-slate-500">No publications yet</div>;
  }

  const activeItem = data.find((d) => d.label === active);

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="rgba(148,163,184,0.15)"
            strokeWidth={stroke}
          />
          {data.map((d) => {
            const frac = total ? d.count / total : 0;
            const len = frac * C;
            const seg = (
              <circle
                key={d.label}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={d.color}
                strokeWidth={active && active !== d.label ? stroke - 5 : stroke}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                opacity={active && active !== d.label ? 0.3 : 1}
                style={{ transition: 'all 0.2s ease' }}
                onMouseEnter={() => setActive(d.label)}
                onMouseLeave={() => setActive(null)}
              />
            );
            offset += len;
            return seg;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-white">
            {activeItem ? activeItem.count : total}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-slate-500">
            {activeItem ? activeItem.label.replace('_', ' ') : 'Total'}
          </span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        {data.map((d) => (
          <div
            key={d.label}
            onMouseEnter={() => setActive(d.label)}
            onMouseLeave={() => setActive(null)}
            className={clsx(
              'flex cursor-default items-center gap-2 rounded-md px-2 py-1 text-xs transition-colors',
              active === d.label ? 'bg-white/5' : '',
            )}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="flex-1 truncate text-slate-300">{d.label.replace('_', ' ')}</span>
            <span className="tabular-nums text-slate-500">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuickAction({
  to,
  state,
  icon: Icon,
  label,
  color,
}: {
  to: string;
  state?: { create?: boolean };
  icon: typeof Library;
  label: string;
  color: string;
}) {
  return (
    <Link
      to={to}
      state={state}
      className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/10"
    >
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
        style={{ backgroundColor: `${color}22` }}
      >
        <Icon className="h-4 w-4" style={{ color }} />
      </span>
      <span className="text-sm font-medium text-slate-200">{label}</span>
      <ArrowUpRight className="ml-auto h-4 w-4 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
    </Link>
  );
}
