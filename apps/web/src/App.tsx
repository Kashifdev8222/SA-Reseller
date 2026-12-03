import { type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import { useSession } from './lib/session';
import { AdminDeskPage } from './pages/AdminDeskPage';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResellerDeskPage } from './pages/ResellerDeskPage';
import { SignInPage } from './pages/SignInPage';
import { WarehouseDeskPage } from './pages/WarehouseDeskPage';

function RequireSession({ children }: { children: ReactNode }) {
  const { ready, session } = useSession();
  if (!ready) return <section className="mx-auto max-w-3xl px-4 py-16">Checking your session…</section>;
  if (!session) return <Navigate to="/sign-in" replace />;
  return children;
}

export function App() {
  return (
    <Routes>
      <Route element={<SiteShell />}>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="login" element={<SignInPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route
          path="app"
          element={
            <RequireSession>
              <ResellerDeskPage />
            </RequireSession>
          }
        />
        <Route
          path="admin"
          element={
            <RequireSession>
              <AdminDeskPage />
            </RequireSession>
          }
        />
        <Route
          path="warehouse"
          element={
            <RequireSession>
              <WarehouseDeskPage />
            </RequireSession>
          }
        />
      </Route>
    </Routes>
  );
}
