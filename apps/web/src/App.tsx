import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DeskShell } from './components/DeskShell';
import { SiteShell } from './components/SiteShell';
import { useSession } from './lib/session';
import { ActivityPage } from './pages/ActivityPage';
import { AdminAdjustmentsPage } from './pages/AdminAdjustmentsPage';
import { AdminCatalogPage } from './pages/AdminCatalogPage';
import { AdminDeliveryPage } from './pages/AdminDeliveryPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { AdminDeskPage } from './pages/AdminDeskPage';
import { AdminStockPage } from './pages/AdminStockPage';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { InfoPage } from './pages/InfoPage';
import { NoticesPage } from './pages/NoticesPage';
import { ParcelPage } from './pages/ParcelPage';
import { ProductPage } from './pages/ProductPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResellerDeskPage } from './pages/ResellerDeskPage';
import { FulfillmentPage } from './pages/FulfillmentPage';
import { ResellerOrdersPage } from './pages/ResellerOrdersPage';
import { SignInPage } from './pages/SignInPage';
import { StatementPage } from './pages/StatementPage';
import { WarehouseDeskPage } from './pages/WarehouseDeskPage';
import { WarehouseReportsPage } from './pages/WarehouseReportsPage';
import { WarehouseQueuePage } from './pages/WarehouseQueuePage';
import { WarehouseTrackingPage } from './pages/WarehouseTrackingPage';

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
  if (!ready) return <section className="mx-auto max-w-3xl px-4 py-16">Checking your session…</section>;
  if (!session) return <Navigate to="/sign-in" replace />;
  return children;
}

export function App() {
  return (
    <>
    <AccountCache />
    <Routes>
      <Route element={<SiteShell />}>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="catalog/product/:slug" element={<ProductPage />} />
        <Route path="catalog/:categorySlug" element={<CatalogPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="about" element={<InfoPage page="about" />} />
        <Route path="contact" element={<InfoPage page="contact" />} />
        <Route path="terms" element={<InfoPage page="terms" />} />
        <Route path="privacy" element={<InfoPage page="privacy" />} />
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="login" element={<SignInPage />} />
        <Route path="register" element={<RegisterPage />} />
      </Route>
      <Route
        element={
          <RequireSession>
            <DeskShell />
          </RequireSession>
        }
      >
        <Route path="app" element={<ResellerDeskPage />} />
        <Route path="app/orders" element={<ResellerOrdersPage />} />
        <Route path="notices" element={<NoticesPage />} />
        <Route path="app/statement" element={<StatementPage />} />
        <Route path="app/fulfillment" element={<FulfillmentPage />} />
        <Route path="app/fulfillment/:id/parcel" element={<ParcelPage />} />
        <Route path="admin" element={<AdminDeskPage />} />
        <Route path="admin/catalog" element={<AdminCatalogPage />} />
        <Route path="admin/stock" element={<AdminStockPage />} />
        <Route path="admin/reports" element={<AdminReportsPage />} />
        <Route path="admin/activity" element={<ActivityPage />} />
        <Route path="admin/adjustments" element={<AdminAdjustmentsPage />} />
        <Route path="admin/delivery" element={<AdminDeliveryPage />} />
        <Route path="warehouse" element={<WarehouseDeskPage />} />
        <Route path="warehouse/stock" element={<AdminStockPage />} />
        <Route path="warehouse/reports" element={<WarehouseReportsPage />} />
        <Route path="warehouse/queue" element={<WarehouseQueuePage />} />
        <Route path="warehouse/tracking" element={<WarehouseTrackingPage />} />
      </Route>
    </Routes>
    </>
  );
}
