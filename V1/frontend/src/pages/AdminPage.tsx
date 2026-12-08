import { Navigate, NavLink, useParams } from 'react-router-dom';
import { Library, ScrollText, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import clsx from 'clsx';
import { SettingsPanel } from '../components/SettingsPanel';
import { UsersPanel } from '../components/admin/UsersPanel';
import { AuditPanel } from '../components/admin/AuditPanel';
import { LibraryPanel } from '../components/admin/LibraryPanel';

const sections = [
  {
    id: 'users',
    label: 'Users',
    hint: 'Add accounts, assign roles, reset passwords, and disable access',
    icon: Users,
  },
  {
    id: 'audit',
    label: 'Audit log',
    hint: 'Sign-ins and changes made in the library',
    icon: ScrollText,
  },
  {
    id: 'library',
    label: 'Library',
    hint: 'Every publication, including drafts and archived issues',
    icon: Library,
  },
  {
    id: 'settings',
    label: 'Customization',
    hint: 'Names, color, and which areas of the product are available',
    icon: SlidersHorizontal,
  },
] as const;

export function AdminPage() {
  const { section } = useParams();
  const current = sections.find((item) => item.id === section);
  if (!current) return <Navigate to="/admin/users" replace />;

  return (
    <div className="mx-auto max-w-6xl px-8 py-8">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-rose-400" />
        <h1 className="text-2xl font-bold text-white">Administration</h1>
      </div>
      <p className="mt-1 text-sm text-slate-400">{current.hint}</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {sections.map((item) => (
          <NavLink
            key={item.id}
            to={`/admin/${item.id}`}
            className={({ isActive }) => clsx('btn', isActive ? 'btn-primary' : 'btn-ghost')}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </div>

      {current.id === 'users' && <UsersPanel />}
      {current.id === 'audit' && <AuditPanel />}
      {current.id === 'library' && <LibraryPanel />}
      {current.id === 'settings' && <SettingsPanel />}
    </div>
  );
}
