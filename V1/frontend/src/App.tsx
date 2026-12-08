import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PublicationsPage } from './pages/PublicationsPage';
import { PublicationViewerPage } from './pages/PublicationViewerPage';
import { SearchPage } from './pages/SearchPage';
import { PartsPage } from './pages/PartsPage';
import { MediaPage } from './pages/MediaPage';
import { BookmarksPage } from './pages/BookmarksPage';
import { AdminPage } from './pages/AdminPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ProfilePage } from './pages/ProfilePage';

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-400">Loading…</div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/approvals" element={<ApprovalsPage />} />
        <Route path="/publications/:id" element={<PublicationViewerPage />} />
        <Route path="/publications/:id/dm/:dmId" element={<PublicationViewerPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/parts" element={<PartsPage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
        <Route path="/admin/:section" element={<AdminPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
