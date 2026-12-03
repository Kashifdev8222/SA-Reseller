import { Route, Routes } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import { AdminHomePage } from './pages/AdminHomePage';
import { CatalogPage } from './pages/CatalogPage';
import { DashboardHomePage } from './pages/DashboardHomePage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { RegisterPage } from './pages/RegisterPage';
import { SignInPage } from './pages/SignInPage';
import { WarehouseHomePage } from './pages/WarehouseHomePage';

export function App() {
  return (
    <Routes>
      <Route element={<SiteShell />}>
        <Route index element={<HomePage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="how-it-works" element={<HowItWorksPage />} />
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="app" element={<DashboardHomePage audience="Reseller" />} />
        <Route path="admin" element={<AdminHomePage />} />
        <Route path="warehouse" element={<WarehouseHomePage />} />
      </Route>
    </Routes>
  );
}
