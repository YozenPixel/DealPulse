import { Helmet } from 'react-helmet-async';
import { ProductDashboard } from '@/components/dashboard/product-dashboard';
import { ErrorBoundary } from '@/components/error-boundary';
import { Footer } from '@/components/footer';
import { useTranslations } from '@/stores/ui-store';

export default function Dashboard() {
  const { t } = useTranslations();

  return (
    <div className="flex min-h-full flex-col">
      <Helmet>
        <title>{t.dashboard.metaTitle}</title>
      </Helmet>
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <ErrorBoundary>
          <ProductDashboard />
        </ErrorBoundary>
      </div>
      <Footer />
    </div>
  );
}
