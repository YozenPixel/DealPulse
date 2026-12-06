import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import Providers from '@/providers/query-provider';
import { Navbar } from '@/components/navbar';
import { ThemeWatcher } from '@/components/theme-watcher';
import { SkipLink } from '@/components/skip-link';
import { ScrollToTop } from '@/components/scroll-to-top';
import { ErrorBoundary } from '@/components/error-boundary';
import HomePage from '@/pages/Home';
import DashboardPage from '@/pages/Dashboard';
import ProductDetailPage from '@/pages/ProductDetail';
import NotFoundPage from '@/pages/NotFound';
import AlertActionPage from '@/pages/AlertAction';

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Providers>
        <SkipLink />
        <ThemeWatcher />
        <Navbar />
        <ErrorBoundary>
          <main id="main-content" className="min-w-0 flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route
                path="/alerts/confirm"
                element={<AlertActionPage action="confirm" />}
              />
              <Route
                path="/alerts/unsubscribe"
                element={<AlertActionPage action="unsubscribe" />}
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
        </ErrorBoundary>
      </Providers>
    </BrowserRouter>
    </HelmetProvider>
  );
}
