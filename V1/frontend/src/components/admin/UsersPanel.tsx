import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Loader2, Pencil, Trash2, UserPlus } from 'lucide-react';
import clsx from 'clsx';
import { api, apiMessage, Role, User } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { roleColor } from '../../lib/ui';
import { Field, Modal } from '../Modal';

const roles: Role[] = ['ADMIN', 'AUTHOR', 'REVIEWER', 'VIEWER'];

const roleHelp: { role: Role; text: string }[] = [
  { role: 'ADMIN', text: 'Users, settings, and the whole library' },
  { role: 'AUTHOR', text: 'Create, edit, and revise publications' },
  { role: 'REVIEWER', text: 'Edit content and move a publication through review' },
  { role: 'VIEWER', text: 'Read the library' },
];

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; user: User }
  | { kind: 'password'; user: User }
  | null;

const emptyForm = { fullName: '', email: '', username: '', role: 'VIEWER' as Role, password: '' };

export function UsersPanel() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState(emptyForm);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<User[]>('/users')).data,
  });

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return users ?? [];
    return (users ?? []).filter((user) =>
      [user.fullName, user.email, user.username, user.role].some((value) =>
        value?.toLowerCase().includes(term),
      ),
    );
  }, [users, query]);

  const save = useMutation({
    mutationFn: async () => {
      if (dialog?.kind === 'create') {
        return api.post('/users', form);
      }
      if (dialog?.kind === 'edit') {
        return api.patch(`/users/${dialog.user.id}`, {
          fullName: form.fullName,
          email: form.email,
          username: form.username,
          role: form.role,
        });
      }
      if (dialog?.kind === 'password') {
        return api.patch(`/users/${dialog.user.id}`, { password: form.password });
      }
      throw new Error('Nothing to save');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['audit'] });
      setDialog(null);
      setError('');
    },
    onError: (e) => setError(apiMessage(e, 'Could not save the account')),
  });

  const updateRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) => api.patch(`/users/${id}`, { role }),
    onSuccess: () => {
      setError('');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => setError(apiMessage(e, 'Could not change the role')),
  });

  const toggleActive = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/users/${id}`, { isActive }),
    onSuccess: () => {
      setError('');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => setError(apiMessage(e, 'Could not change the account status')),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      setError('');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => setError(apiMessage(e, 'Could not remove the account')),
  });

  const openCreate = () => {
    setForm(emptyForm);
    setConfirmPassword('');
    setError('');
    setDialog({ kind: 'create' });
  };

  const openEdit = (user: User) => {
    setForm({
      fullName: user.fullName,
      email: user.email,
      username: user.username,
      role: user.role,
      password: '',
    });
    setConfirmPassword('');
    setError('');
    setDialog({ kind: 'edit', user });
  };

  const openPassword = (user: User) => {
    setForm({ ...emptyForm, password: '' });
    setConfirmPassword('');
    setError('');
    setDialog({ kind: 'password', user });
  };

  const passwordMismatch = dialog?.kind !== 'edit' && form.password !== confirmPassword;
  const canSave =
    dialog?.kind === 'password'
      ? form.password.length >= 6 && !passwordMismatch
      : dialog?.kind === 'create'
        ? Boolean(form.fullName.trim() && form.email.trim() && form.username.trim().length >= 3) &&
          form.password.length >= 6 &&
          !passwordMismatch
        : Boolean(form.fullName.trim() && form.email.trim() && form.username.trim().length >= 3);

  return (
    <div className="mt-5 space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {roleHelp.map((item) => (
          <div key={item.role} className="card px-3 py-2">
            <span className={clsx('badge', roleColor[item.role])}>{item.role}</span>
            <p className="mt-1 text-xs text-slate-500">{item.text}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          className="input max-w-xs"
          placeholder="Search name, email, or username"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn-primary ml-auto" onClick={openCreate}>
          <UserPlus className="h-4 w-4" />
          Add user
        </button>
      </div>

      {error && !dialog && <div className="text-sm text-rose-400">{error}</div>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">User</th>
              <th className="px-4 py-3 text-left">Role</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Last login</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Loading accounts…
                </td>
              </tr>
            )}
            {visible.map((user) => {
              const self = user.id === me?.id;
              return (
                <tr key={user.id} className="border-t border-white/5">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-200">
                      {user.fullName}
                      {self && <span className="ml-2 text-xs font-normal text-slate-500">You</span>}
                    </div>
                    <div className="text-xs text-slate-500">{user.email}</div>
                    <div className="font-mono text-xs text-slate-500">{user.username}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={user.role}
                      onChange={(e) => updateRole.mutate({ id: user.id, role: e.target.value as Role })}
                      className={clsx('badge cursor-pointer border-0 outline-none', roleColor[user.role])}
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      disabled={self}
                      title={self ? 'You cannot disable your own account' : undefined}
                      onClick={() => toggleActive.mutate({ id: user.id, isActive: !user.isActive })}
                      className={clsx(
                        'badge',
                        user.isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-zinc-500/15 text-zinc-400',
                        self ? 'cursor-default' : 'cursor-pointer',
                      )}
                    >
                      {user.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost px-2 py-1" title="Edit account" onClick={() => openEdit(user)}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        className="btn-ghost px-2 py-1"
                        title="Reset password"
                        onClick={() => openPassword(user)}
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        className="btn-ghost px-2 py-1 text-rose-300"
                        title={self ? 'You cannot remove your own account' : 'Remove account'}
                        disabled={self}
                        onClick={() => {
                          if (confirm(`Remove ${user.fullName}? Publications they created stay in the library.`)) {
                            remove.mutate(user.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!isLoading && visible.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  No accounts match that search
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={
          dialog?.kind === 'create'
            ? 'Add user'
            : dialog?.kind === 'password'
              ? `Reset password — ${dialog.user.fullName}`
              : dialog?.kind === 'edit'
                ? `Edit ${dialog.user.fullName}`
                : 'Account'
        }
      >
        <div className="space-y-3">
          {dialog?.kind !== 'password' && (
            <>
              <Field label="Full name">
                <input
                  className="input"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </Field>
              <Field label="Email">
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </Field>
              <Field label="Username" hint="At least 3 characters. Used to sign in.">
                <input
                  className="input"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
              </Field>
              <Field label="Role">
                <select
                  className="input"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          {dialog?.kind !== 'edit' && (
            <>
              <Field label={dialog?.kind === 'password' ? 'New password' : 'Temporary password'} hint="At least 6 characters">
                <input
                  className="input"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </Field>
              <Field label="Confirm password">
                <input
                  className="input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </Field>
              {passwordMismatch && confirmPassword.length > 0 && (
                <div className="text-sm text-rose-400">Passwords do not match</div>
              )}
            </>
          )}
          {error && dialog && <div className="text-sm text-rose-400">{error}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button className="btn-primary" disabled={!canSave || save.isPending} onClick={() => save.mutate()}>
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {dialog?.kind === 'create' ? 'Create account' : 'Save'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
