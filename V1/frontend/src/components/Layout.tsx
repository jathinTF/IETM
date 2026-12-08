import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Library,
  Search,
  Package,
  Bookmark,
  ShieldCheck,
  LogOut,
  CircuitBoard,
  Image,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  User as UserIcon,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useAppConfig } from '../lib/config';
import { AppSettings } from '../lib/settings';
import { api, Publication } from '../lib/api';
import { CommandPalette } from './CommandPalette';
import { roleColor } from '../lib/ui';
import clsx from 'clsx';

const nav: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  feature?: keyof AppSettings['features'];
}[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/publications', label: 'Publications', icon: Library },
  { to: '/search', label: 'Search', icon: Search, feature: 'search' },
  { to: '/parts', label: 'Parts Catalog', icon: Package, feature: 'parts' },
  { to: '/media', label: 'Media Library', icon: Image, feature: 'media' },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark, feature: 'bookmarks' },
];

const adminLinks = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/audit', label: 'Audit log' },
  { to: '/admin/library', label: 'Library' },
  { to: '/admin/settings', label: 'Customization' },
];

export function Layout() {
  const { hasRole } = useAuth();
  const { branding, features } = useAppConfig();
  const location = useLocation();

  // Auto-collapse the global nav when reading a publication for more space.
  const inViewer = /^\/publications\/[^/]+/.test(location.pathname);
  const inAdmin = location.pathname.startsWith('/admin');
  const [collapsed, setCollapsed] = useState(inViewer);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    setCollapsed(inViewer);
  }, [inViewer]);
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const showAdmin = hasRole('ADMIN');
  const showApprovals = hasRole('ADMIN', 'AUTHOR', 'REVIEWER');
  const baseItems = nav.filter((item) => !item.feature || features[item.feature]);
  const libraryItems = showApprovals
    ? [
        ...baseItems.slice(0, 2),
        { to: '/approvals', label: 'Approvals', icon: ClipboardCheck },
        ...baseItems.slice(2),
      ]
    : baseItems;

  const showLabels = mobileOpen || !collapsed;

  return (
    <div className="flex h-screen overflow-hidden">
      {mobileOpen && (
        <button
          className="no-print fixed inset-0 z-30 bg-black/50 lg:hidden"
          aria-label="Close menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={clsx(
          'no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-[#2a5574] bg-[#14324d] text-[#e8f0f7] transition-transform duration-200 lg:static lg:translate-x-0 lg:transition-[width]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:w-16' : 'lg:w-64',
        )}
      >
        <div
          className={clsx(
            'flex items-center py-5',
            showLabels ? 'gap-2.5 px-5' : 'flex-col gap-3 px-2',
          )}
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--color-brand-500)]/15">
            <CircuitBoard className="h-5 w-5 text-[var(--color-brand-400)]" />
          </div>
          {showLabels && (
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold tracking-tight text-white">{branding.product}</div>
              <div className="text-[10px] uppercase tracking-wider text-[#9eb4c9]">
                {branding.orgShort}
              </div>
            </div>
          )}
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#9eb4c9] hover:bg-white/10 hover:text-white lg:hidden"
            title="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-[#9eb4c9] hover:bg-white/10 hover:text-white lg:block"
            title={collapsed ? 'Expand menu' : 'Collapse menu'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className={clsx('flex-1 space-y-1 overflow-y-auto py-3', showLabels ? 'px-3' : 'px-2')}>
          {showLabels && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8eabc4]">
              Library
            </div>
          )}
          {libraryItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={item.label}
              className={({ isActive }) =>
                clsx(
                    'flex items-center rounded-lg text-[13px] font-medium transition-colors',
                    showLabels ? 'gap-3 px-3 py-2' : 'justify-center p-2.5',
                    isActive
                      ? 'bg-white/15 text-white shadow-[inset_3px_0_0_0_var(--color-brand-300)]'
                      : 'text-[#c5d4e4] hover:bg-white/10 hover:text-white',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {showLabels && item.label}
            </NavLink>
          ))}
          {showAdmin && (
            <div className={showLabels ? 'pt-4' : 'pt-2'}>
              {showLabels && (
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8eabc4]">
                  Administration
                </div>
              )}
              <NavLink
                to="/admin"
                title="Administration"
                className={({ isActive }) =>
                  clsx(
                    'flex items-center rounded-lg text-[13px] font-medium transition-colors',
                    showLabels ? 'gap-3 px-3 py-2' : 'justify-center p-2.5',
                    isActive
                      ? 'bg-white/15 text-white shadow-[inset_3px_0_0_0_var(--color-brand-300)]'
                      : 'text-[#c5d4e4] hover:bg-white/10 hover:text-white',
                )
              }
            >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {showLabels && <span className="flex-1">Administration</span>}
                {showLabels && (
                  <ChevronRight className={clsx('h-3.5 w-3.5 transition-transform', inAdmin && 'rotate-90')} />
                )}
              </NavLink>
              {inAdmin && showLabels && (
                <div className="ml-4 mt-1 space-y-0.5 border-l border-[#2a5574] pl-2">
                  {adminLinks.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      className={({ isActive }) =>
                        clsx(
                          'block rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-white/15 text-white'
                            : 'text-[#9eb4c9] hover:bg-white/10 hover:text-white',
                        )
                      }
                    >
                      {link.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onOpenMenu={() => setMobileOpen(true)} />
        <main className="content-surface min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <Outlet />
        </main>
        <footer
          className={clsx(
            'no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t-[3px] border-[var(--color-brand-500)] bg-[#14324d] px-4 py-2 text-[11px] text-[#c5d4e4]',
            inViewer && 'hidden',
          )}
        >
          <span className="min-w-0">
            &copy; {new Date().getFullYear()} {branding.org}. All rights reserved.
          </span>
          <span className="min-w-0 font-medium text-[#9eb4c9]">{branding.footerCredit}</span>
        </footer>
      </div>

      {features.commandPalette && <CommandPalette />}
    </div>
  );
}

function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { features } = useAppConfig();
  const [q, setQ] = useState('');
  const publicationId = location.pathname.match(/^\/publications\/([^/]+)/)?.[1];
  const { data: publication } = useQuery({
    queryKey: ['publication', publicationId],
    queryFn: async () => (await api.get<Publication>(`/publications/${publicationId}`)).data,
    enabled: Boolean(publicationId),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    if (query) navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  const crumbs = breadcrumbs(location.pathname, publication?.title);

  return (
    <header className="no-print flex h-14 shrink-0 items-center gap-3 border-b-[3px] border-[var(--color-brand-500)] bg-[#14324d] px-3 font-sans text-[#e8f0f7] sm:px-4">
      <button
        onClick={onOpenMenu}
        className="rounded-lg p-2 text-[#c5d4e4] hover:bg-white/10 hover:text-white lg:hidden"
        title="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-sm md:flex">
        {crumbs.map((crumb, index) => (
          <span key={crumb.label} className="flex min-w-0 items-center gap-1">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#6f8eaa]" />}
            {crumb.to && index < crumbs.length - 1 ? (
              <button
                onClick={() => navigate(crumb.to!)}
                className="truncate text-[#9eb4c9] hover:text-white"
              >
                {crumb.label}
              </button>
            ) : (
              <span className="truncate font-medium text-white">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>

      {features.search && (
        <form onSubmit={submit} className="relative ml-auto min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8eabc4]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search technical content…"
            className="h-9 w-full min-w-0 rounded-lg border border-[#2a5574] bg-[#0f2740] pl-9 pr-3 text-sm text-[#e8f0f7] placeholder:text-[#8eabc4] outline-none focus:border-[var(--color-brand-300)] sm:pr-16"
          />
          {features.commandPalette && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('cmdk:open'))}
              className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#c5d4e4] hover:text-white sm:block"
              title="Quick jump (Ctrl+K)"
            >
              Ctrl K
            </button>
          )}
        </form>
      )}

      <div className={features.search ? '' : 'ml-auto'}>
        <UserMenu />
      </div>
    </header>
  );
}

function breadcrumbs(pathname: string, publicationTitle?: string) {
  const adminNames: Record<string, string> = {
    users: 'Users',
    audit: 'Audit log',
    library: 'Library',
    settings: 'Customization',
  };
  if (pathname === '/') return [{ label: 'Dashboard' }];
  if (pathname.startsWith('/publications/')) {
    return [
      { label: 'Publications', to: '/publications' },
      { label: publicationTitle || 'Manual' },
    ];
  }
  if (pathname.startsWith('/publications')) return [{ label: 'Publications' }];
  if (pathname.startsWith('/approvals')) return [{ label: 'Approvals' }];
  if (pathname.startsWith('/search')) return [{ label: 'Search' }];
  if (pathname.startsWith('/parts')) return [{ label: 'Parts catalog' }];
  if (pathname.startsWith('/media')) return [{ label: 'Media library' }];
  if (pathname.startsWith('/bookmarks')) return [{ label: 'Bookmarks' }];
  if (pathname.startsWith('/profile')) return [{ label: 'Profile' }];
  if (pathname.startsWith('/admin')) {
    const section = pathname.split('/')[2];
    return [
      { label: 'Administration', to: '/admin/users' },
      { label: adminNames[section] || 'Administration' },
    ];
  }
  return [{ label: 'IETM' }];
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-white/10"
      >
        <div className="grid h-8 w-8 place-items-center rounded-full bg-[var(--color-brand-500)] text-sm font-semibold text-white">
          {user?.fullName?.charAt(0) ?? 'U'}
        </div>
        <div className="hidden min-w-0 text-left sm:block">
          <div className="max-w-[10rem] truncate text-sm font-medium text-white">
            {user?.fullName}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-[#9eb4c9]">{user?.role}</div>
        </div>
        <ChevronDown className="h-4 w-4 text-[#9eb4c9]" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-[#2a5574] bg-[#1b4264] shadow-xl shadow-black/30">
          <div className="flex items-center gap-3 border-b border-[#2a5574] px-4 py-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--color-brand-500)] text-base font-semibold text-white">
              {user?.fullName?.charAt(0) ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-white">{user?.fullName}</div>
              <div className="truncate text-xs text-[#9eb4c9]">{user?.email}</div>
              <span className={clsx('badge mt-1', roleColor[user?.role ?? 'VIEWER'])}>
                {user?.role}
              </span>
            </div>
          </div>
          <div className="p-1.5">
            <NavLink
              to="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-[#e8f0f7] hover:bg-white/10"
            >
              <UserIcon className="h-4 w-4" />
              My profile
            </NavLink>
            <button
              onClick={() => {
                setOpen(false);
                logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-200 hover:bg-rose-500/20"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
