import { FormEvent, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CircuitBoard, Loader2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/config';

const demoAccounts = [
  { role: 'Admin', id: 'admin@techfluent.in', pw: 'admin123' },
  { role: 'Author', id: 'author@ietm.local', pw: 'author123' },
  { role: 'Viewer', id: 'viewer@ietm.local', pw: 'viewer123' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const { branding } = useAppConfig();
  const [identifier, setIdentifier] = useState('admin@techfluent.in');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(identifier, password);
    } catch {
      setError('Invalid credentials. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#d5e2ee] p-4 font-sans">
      <div className="grid w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-xl shadow-[#14324d]/15 md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-[#14324d] p-7 text-white md:flex">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/10">
              <CircuitBoard className="h-5 w-5 text-[var(--color-brand-300)]" />
            </div>
            <span className="text-base font-semibold tracking-tight">{branding.product}</span>
          </div>
          <div>
            <h2 className="font-serif text-xl font-semibold leading-snug text-white">
              {branding.tagline}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#c5d4e4]">
              Procedures, parts, and drawings in one technical library.
            </p>
          </div>
          <div className="text-xs text-[#9eb4c9]">{branding.org}</div>
        </div>

        <div className="p-7">
          <div className="mb-5 flex items-center gap-2.5 md:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#14324d] text-white">
              <CircuitBoard className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#14324d]">{branding.product}</div>
              <div className="text-xs text-slate-500">{branding.org}</div>
            </div>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Access your technical library</p>

          <form onSubmit={submit} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Email or username
              </label>
              <input
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[var(--color-brand-500)] focus:bg-white focus:ring-2 focus:ring-[var(--color-brand-500)]/20"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">Password</label>
              <input
                type="password"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-[var(--color-brand-500)] focus:bg-white focus:ring-2 focus:ring-[var(--color-brand-500)]/20"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <div className="text-sm text-rose-700">{error}</div>}
            <button type="submit" className="btn-primary h-10 w-full" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign in
            </button>
          </form>

          {branding.showDemoLogins && (
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-1.5 text-xs font-medium text-slate-500">Demo accounts</div>
              <div className="space-y-1">
                {demoAccounts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(a.id);
                      setPassword(a.pw);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-white"
                  >
                    <span className="font-medium text-slate-700">{a.role}</span>
                    <span className="text-slate-500">{a.id}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
