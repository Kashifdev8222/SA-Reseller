import { type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
import { WarehouseReportsPage } from './pages/WarehouseReportsPage';
import { WarehouseQueuePage } from './pages/WarehouseQueuePage';
import { WarehouseTrackingPage } from './pages/WarehouseTrackingPage';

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
        <Route
          path="app"
          element={
            <RequireSession>
              <ResellerDeskPage />
            </RequireSession>
          }
        />
        <Route
          path="app/orders"
          element={
            <RequireSession>
              <ResellerOrdersPage />
            </RequireSession>
          }
        />
        <Route
          path="notices"
          element={
            <RequireSession>
              <NoticesPage />
            </RequireSession>
          }
        />
        <Route
          path="app/statement"
          element={
            <RequireSession>
              <StatementPage />
            </RequireSession>
          }
        />
        <Route
          path="app/fulfillment"
          element={
            <RequireSession>
              <FulfillmentPage />
            </RequireSession>
          }
        />
        <Route
          path="app/fulfillment/:id/parcel"
          element={
            <RequireSession>
              <ParcelPage />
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
          path="admin/catalog"
          element={
            <RequireSession>
              <AdminCatalogPage />
            </RequireSession>
          }
        />
        <Route
          path="admin/stock"
          element={
            <RequireSession>
              <AdminStockPage />
            </RequireSession>
          }
        />
        <Route
          path="admin/reports"
          element={
            <RequireSession>
              <AdminReportsPage />
            </RequireSession>
          }
        />
        <Route
          path="admin/activity"
          element={
            <RequireSession>
              <ActivityPage />
            </RequireSession>
          }
        />
        <Route
          path="admin/adjustments"
          element={
            <RequireSession>
              <AdminAdjustmentsPage />
            </RequireSession>
          }
        />
        <Route
          path="admin/delivery"
          element={
            <RequireSession>
              <AdminDeliveryPage />
            </RequireSession>
          }
        />
        <Route
          path="warehouse"
          element={
            <RequireSession>
              <AdminStockPage />
            </RequireSession>
          }
        />
        <Route
          path="warehouse/reports"
          element={
            <RequireSession>
              <WarehouseReportsPage />
            </RequireSession>
          }
        />
        <Route
          path="warehouse/queue"
          element={
            <RequireSession>
              <WarehouseQueuePage />
            </RequireSession>
          }
        />
        <Route
          path="warehouse/tracking"
          element={
            <RequireSession>
              <WarehouseTrackingPage />
            </RequireSession>
          }
        />
      </Route>
    </Routes>
  );
}
