import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  ChevronRight,
  LineChart,
  Store,
  Tag,
  TrendingDown,
} from 'lucide-react';
import { HeroAlertSignup } from '@/components/hero-alert-signup';
import { Footer } from '@/components/footer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/dashboard/product-card';
import { ProductThumbnail } from '@/components/dashboard/product-thumbnail';
import { fetchProducts } from '@/services/product-service';
import { computePriceStats, formatPrice, formatTrend } from '@/lib/format';
import { useTranslations } from '@/stores/ui-store';

export default function Home() {
  const { locale, t } = useTranslations();

  const { data } = useQuery({
    queryKey: ['home-featured-products'],
    queryFn: () => fetchProducts({ limit: 6 }),
  });

  const products = data?.products ?? [];
  const dropCandidates = products
    .filter((item) => item.trend < 0)
    .sort((a, b) => a.trend - b.trend);
  const topDrops = (
    dropCandidates.length > 0
      ? dropCandidates
      : [...products].sort((a, b) => a.trend - b.trend)
  ).slice(0, 3);
  const categories = Array.from(new Set(products.map((p) => p.category))).slice(0, 6);
  const stepIcons = [Store, LineChart, Bell];

  return (
    <div className="flex min-h-full flex-col">
      <Helmet>
        <title>{t.home.metaTitle}</title>
      </Helmet>

      {/* Split Commerce Hero */}
      <section className="border-b border-[var(--border-subtle)] bg-surface-default">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="min-w-0 lg:col-span-7">
            <h1 className="max-w-2xl text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.08]">
              {t.home.heroTitle}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300 sm:text-lg">
              {t.home.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/dashboard">
                  <span>{t.home.heroPrimaryCta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#how-it-works">{t.home.heroSecondaryCta}</a>
              </Button>
            </div>

            <div className="max-w-xl">
              <HeroAlertSignup />
            </div>
          </div>

          {/* AliExpress-inspired Live Drops Spotlight */}
          <div className="min-w-0 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/60 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    {t.home.spotlightTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {t.home.spotlightSubtitle}
                  </p>
                </div>
                <Link
                  to="/dashboard"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
                >
                  <span>{t.home.spotlightAllDeals}</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-4 space-y-2.5">
                {topDrops.length > 0 ? (
                  topDrops.map((item) => {
                    if (item.price === null) return null;
                    const stats = computePriceStats(item.priceHistory, item.price);
                    const isDrop = item.trend < 0;
                    return (
                      <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-surface-default px-3.5 py-2.5 transition-all hover:border-zinc-300 hover:shadow-xs dark:hover:border-zinc-700"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <ProductThumbnail
                            name={item.name}
                            category={item.category}
                            imageUrl={item.imageUrl}
                            className="h-12 w-12 shrink-0 rounded-lg"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {item.name}
                              </span>
                              {isDrop && (
                                <Badge variant="brand" className="shrink-0">
                                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                                  {formatTrend(item.trend)}
                                </Badge>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                              {item.category}
                              {stats.savingsAmount > 0 &&
                                ` · ${t.home.spotlightSave} ${formatPrice(stats.savingsAmount, locale)}`}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-base font-bold text-foreground">
                            {formatPrice(item.price, locale)}
                          </p>
                          {stats.maxPrice > item.price && (
                            <p className="text-xs text-zinc-400 line-through">
                              {formatPrice(stats.maxPrice, locale)}
                            </p>
                          )}
                        </div>
                      </Link>
                    );
                  })
                ) : (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="h-16 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-surface-default"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Quick-Filter Strip */}
      {categories.length > 0 && (
        <section className="border-b border-[var(--border-subtle)] bg-background py-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2.5 px-4 sm:px-6 lg:px-8">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.home.categoriesTitle}
            </span>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-surface-default px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
            >
              <Tag className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
              <span>{t.categories.all}</span>
            </Link>
            {categories.map((category) => (
              <Link
                key={category}
                to={`/dashboard?category=${encodeURIComponent(category)}`}
                className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-surface-default px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] dark:text-zinc-300"
              >
                {category}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Live Products */}
      {products.length > 0 && (
        <section className="py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  {t.home.featuredTitle}
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  {t.home.featuredSubtitle}
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/dashboard">
                  <span>{t.home.viewAllCatalog}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {products.slice(0, 3).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How DealPulse Works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 border-t border-[var(--border-subtle)] bg-surface-default py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            {t.home.stepsTitle}
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {t.home.steps.map((step, index) => {
              const Icon = stepIcons[index] ?? Store;
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/40 p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold tabular-nums text-zinc-400">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
