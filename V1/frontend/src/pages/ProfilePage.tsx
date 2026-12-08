import { Mail, AtSign, ShieldCheck, Clock, LogOut } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../lib/auth';
import { roleColor } from '../lib/ui';

export function ProfilePage() {
  const { user, logout } = useAuth();

  if (!user) return null;

  const rows = [
    { icon: Mail, label: 'Email', value: user.email },
    { icon: AtSign, label: 'Username', value: user.username },
    { icon: ShieldCheck, label: 'Role', value: user.role },
    {
      icon: Clock,
      label: 'Last sign-in',
      value: user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : '—',
    },
  ];

  return (
    <div className="mx-auto max-w-2xl px-8 py-8">
      <h1 className="text-2xl font-bold text-white">My profile</h1>
      <p className="mt-1 text-sm text-slate-400">Your account details</p>

      <div className="card mt-6 p-6">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-full bg-[var(--color-ink-700)] text-2xl font-semibold text-slate-200">
            {user.fullName?.charAt(0) ?? 'U'}
          </div>
          <div className="min-w-0">
            <div className="text-lg font-semibold text-white">{user.fullName}</div>
            <span className={clsx('badge mt-1', roleColor[user.role])}>{user.role}</span>
          </div>
        </div>

        <dl className="mt-6 divide-y divide-white/5 border-t border-white/5">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-3">
              <dt className="flex items-center gap-3 text-sm text-slate-400 sm:w-40">
                <r.icon className="h-4 w-4 shrink-0 text-slate-500" />
                {r.label}
              </dt>
              <dd className="min-w-0 break-words text-sm font-medium text-slate-200">{r.value}</dd>
            </div>
          ))}
        </dl>

        <button
          onClick={() => logout()}
          className="mt-6 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/20"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
