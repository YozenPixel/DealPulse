import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { Home, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/footer';
import { useTranslations } from '@/stores/ui-store';

export default function NotFound() {
  const { t } = useTranslations();

  return (
    <div className="flex min-h-full flex-col">
      <Helmet>
        <title>{t.notFound.metaTitle}</title>
      </Helmet>
      <div className="flex flex-1 items-center justify-center px-6 py-20">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-surface-default">
            <SearchX className="h-8 w-8 text-[var(--brand)]" aria-hidden="true" />
          </div>
          <h1 className="text-6xl font-bold tracking-tight tabular-nums text-foreground">
            404
          </h1>
          <p className="mt-4 text-lg font-medium text-zinc-600 dark:text-zinc-300">
            {t.notFound.description}
          </p>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {t.notFound.hint}
          </p>
          <Button asChild className="mt-8">
            <Link to="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{t.notFound.backHome}</span>
            </Link>
          </Button>
        </div>
      </div>
      <Footer />
    </div>
  );
}
