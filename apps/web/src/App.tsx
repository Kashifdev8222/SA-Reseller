import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useSession } from './lib/session';
import { useAccount } from './shop/account';
import { PublicCatalogue } from './shop/catalogue';
import { Home } from './shop/home';
import { Portal } from './shop/portal';
import { PreviewProvider } from './shop/preview-state';
import { AccountPage, InfoPage, ProductDetail, SetPasswordPage } from './shop/public-pages';
import type { Role } from './shop/platform';

function AuthLinkGate() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const pending = sessionStorage.getItem('ra-auth-type');
    if ((pending === 'invite' || pending === 'recovery') && location.pathname !== '/set-password') {
      navigate('/set-password', { replace: true });
    }
  }, [location.pathname, navigate]);
  return null;
}

function AccountCache() {
  const { ready, session } = useSession();
  const queryClient = useQueryClient();
  const seen = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!ready) return;
    const next = session?.user.id ?? null;
    if (seen.current === undefined) {
      seen.current = next;
      return;
    }
    if (seen.current !== next) {
      queryClient.clear();
      seen.current = next;
    }
  }, [ready, session?.user.id, queryClient]);
  return null;
}

function RequireSession({ children }: { children: ReactNode }) {
  const { ready, session } = useSession();
  if (!ready) return <section className="container public-content"><h1>Checking your account…</h1></section>;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

function ProductRoute() {
  const { id = '' } = useParams();
  const { account } = useAccount();
  const approved = account?.reseller?.status === 'active' || Boolean(account?.permissions.includes('admin.access'));
  return <ProductDetail id={id} approved={approved} />;
}

function PortalRoute({ role }: { role: Role }) {
  const { pathname } = useLocation();
  const section = pathname.split('/').filter(Boolean)[1] ?? '';
  return (
    <PreviewProvider>
      <Portal role={role} section={section} />
    </PreviewProvider>
  );
}

export function App() {
  return (
    <>
      <AccountCache />
      <AuthLinkGate />
      <Routes>
        <Route index element={<Home />} />
        <Route path="products" element={<PublicCatalogue />} />
        <Route path="products/:id" element={<ProductRoute />} />
        <Route path="how-it-works" element={<InfoPage page="how-it-works" />} />
        <Route path="services" element={<InfoPage page="services" />} />
        <Route path="about" element={<InfoPage page="about" />} />
        <Route path="contact" element={<InfoPage page="contact" />} />
        <Route path="faq" element={<InfoPage page="faq" />} />
        <Route path="terms" element={<InfoPage page="terms" />} />
        <Route path="privacy" element={<InfoPage page="privacy" />} />
        <Route path="register" element={<AccountPage type="register" />} />
        <Route path="login" element={<AccountPage type="login" />} />
        <Route path="forgot-password" element={<AccountPage type="forgot-password" />} />
        <Route path="set-password" element={<SetPasswordPage />} />
        <Route path="sign-in" element={<Navigate to="/login" replace />} />
        <Route path="catalog" element={<Navigate to="/products" replace />} />
        <Route path="catalog/:slug" element={<Navigate to="/products" replace />} />
        <Route path="app/*" element={<Navigate to="/reseller" replace />} />
        <Route path="reseller" element={<RequireSession><PortalRoute role="reseller" /></RequireSession>} />
        <Route path="reseller/*" element={<RequireSession><PortalRoute role="reseller" /></RequireSession>} />
        <Route path="admin" element={<RequireSession><PortalRoute role="admin" /></RequireSession>} />
        <Route path="admin/*" element={<RequireSession><PortalRoute role="admin" /></RequireSession>} />
        <Route path="warehouse" element={<RequireSession><PortalRoute role="warehouse" /></RequireSession>} />
        <Route path="warehouse/*" element={<RequireSession><PortalRoute role="warehouse" /></RequireSession>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
