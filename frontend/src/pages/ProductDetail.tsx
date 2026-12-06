import { useEffect, useId, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Heart,
  Minus,
  ShieldCheck,
  Store,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FeedbackPanel } from '@/components/ui/feedback-panel';
import { Input } from '@/components/ui/input';
import { Footer } from '@/components/footer';
import { ProductThumbnail } from '@/components/dashboard/product-thumbnail';
import { SparklineChart } from '@/components/dashboard/sparkline-chart';
import { createPriceAlert } from '@/services/alert-service';
import { fetchProductById, ProductFetchError } from '@/services/product-service';
import {
  computeBuyingVerdict,
  computePriceStats,
  formatPrice,
  formatShortDate,
  formatTrend,
  sanitizeHttpUrl,
} from '@/lib/format';
import { formatMessage } from '@/lib/i18n';
import { useTranslations, useUIStore } from '@/stores/ui-store';

export default function ProductDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const { locale, t } = useTranslations();
  const isSaved = useUIStore((s) => s.watchlistIds.includes(id));
  const toggleWatchlist = useUIStore((s) => s.toggleWatchlist);

  const emailId = useId();
  const targetId = useId();
  const [email, setEmail] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [alertStatus, setAlertStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [alertMessage, setAlertMessage] = useState('');

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['product', id],
    queryFn: () => fetchProductById(id),
    enabled: Boolean(id),
  });

  const product = data?.product;
  const productId = product?.id;

  useEffect(() => {
    setTargetPrice('');
    setAlertStatus('idle');
    setAlertMessage('');
  }, [productId]);

  const handleAlertSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!product) return;

    setAlertStatus('loading');
    try {
      const result = await createPriceAlert({
        email,
        productId: product.id,
        productName: product.name,
        targetPrice: targetPrice ? Number(targetPrice) : undefined,
      });
      setAlertStatus('success');
      setAlertMessage(result.message);
      setEmail('');
    } catch {
      setAlertStatus('error');
      setAlertMessage(t.alertModal.errorMessage);
    }
  };

  const applyQuickDiscount = (pct: number) => {
    if (!product || product.price === null) return;
    const target = Math.max(0.01, Math.round(product.price * (1 - pct / 100) * 100) / 100);
    setTargetPrice(String(target));
  };

  return (
    <div className="flex min-h-full flex-col">
      <Helmet>
        <title>
          {product
            ? `${product.name} | ${t.detail.metaTitleSuffix}`
            : `DealPulse | ${t.detail.metaTitleSuffix}`}
        </title>
      </Helmet>

      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400"
        >
          <Link to="/" className="hover:text-[var(--brand)]">
            {t.detail.breadcrumbHome}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <Link to="/dashboard" className="hover:text-[var(--brand)]">
            {t.detail.breadcrumbCatalog}
          </Link>
          {product && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <Link
                to={`/dashboard?category=${encodeURIComponent(product.category)}`}
                className="hover:text-[var(--brand)]"
              >
                {product.category}
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-medium text-foreground">{product.name}</span>
            </>
          )}
        </nav>

        {isLoading ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-default lg:col-span-7" />
            <div className="h-96 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-surface-default lg:col-span-5" />
          </div>
        ) : isError || !product ? (
          <FeedbackPanel
            variant="error"
            title={error instanceof ProductFetchError && error.status === 404 ? t.detail.notFoundTitle : t.dashboard.errorTitle}
            description={error instanceof ProductFetchError && error.status === 404 ? t.detail.notFoundDescription : t.dashboard.errorDescription}
            actionLabel={t.dashboard.retry}
            onAction={() => refetch()}
          >
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/dashboard">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t.detail.backToCatalog}</span>
              </Link>
            </Button>
          </FeedbackPanel>
        ) : (
          <div className="space-y-8">
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Column: Product Identity + Price History Chart */}
              <Card className="min-w-0 lg:col-span-7">
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{product.category}</Badge>
                      {product.trend < 0 ? (
                        <Badge variant="brand">
                          <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatTrend(product.trend)} · {t.product.trendDrop}
                        </Badge>
                      ) : product.trend > 0 ? (
                        <Badge variant="warning">
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatTrend(product.trend)} · {t.product.trendRise}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatTrend(product.trend)} · {t.product.trendStable}
                        </Badge>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleWatchlist(product.id)}
                      aria-pressed={isSaved}
                      aria-label={isSaved ? t.product.removeFavorite : t.product.addFavorite}
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                        isSaved
                          ? 'border-[var(--brand-soft-border)] bg-[var(--brand-soft)] text-[var(--brand)]'
                          : 'border-[var(--border-subtle)] bg-surface-default text-zinc-600 hover:text-[var(--brand)] dark:text-zinc-300'
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isSaved ? t.product.removeFavorite : t.product.addFavorite}</span>
                    </button>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                    <ProductThumbnail
                      name={product.name}
                      category={product.category}
                      imageUrl={product.imageUrl}
                      className="h-24 w-full shrink-0 sm:h-24 sm:w-32"
                    />
                    <div className="min-w-0">
                      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        {product.name}
                      </h1>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {t.detail.historyTitle} — {t.detail.historySubtitle}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5">
                    <SparklineChart
                      data={product.priceHistory}
                      trend={product.trend}
                      productName={product.name}
                      variant="detailed"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Right Column: Price Summary, 30-day Verdict, Direct Buy CTA & Alert Box */}
              <Card className="min-w-0 lg:col-span-5">
                <CardContent className="p-6">
                  {(() => {
                    const stats = product.price === null ? null : computePriceStats(product.priceHistory, product.price);
                    const verdict = computeBuyingVerdict(product.priceHistory, product.price);
                    const bestOffer = product.offers.find((offer) => offer.id === product.bestOfferId && offer.inStock && offer.priceIsFresh && offer.price !== null);
                    const bestOfferUrl = sanitizeHttpUrl(bestOffer?.url);

                    const verdictTitle =
                      verdict.level === 'lowest'
                        ? t.verdict.lowestTitle
                        : verdict.level === 'good'
                          ? formatMessage(t.verdict.goodTitle, {
                              pct: Math.abs(verdict.vsAvgPct),
                            })
                          : verdict.level === 'high'
                            ? formatMessage(t.verdict.highTitle, {
                                pct: Math.abs(verdict.vsAvgPct),
                              })
                          : verdict.level === 'insufficient' ? t.verdict.insufficientTitle : t.verdict.averageTitle;

                    const verdictDesc =
                      verdict.level === 'lowest'
                        ? t.verdict.lowestDesc
                        : verdict.level === 'good'
                          ? t.verdict.goodDesc
                          : verdict.level === 'high'
                            ? t.verdict.highDesc
                          : verdict.level === 'insufficient' ? t.verdict.insufficientDesc : t.verdict.averageDesc;

                    const isPositiveVerdict =
                      verdict.level === 'lowest' || verdict.level === 'good';

                    return (
                      <>
                        <div className="border-b border-[var(--border-subtle)] pb-5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            {t.product.bestPriceLabel}
                          </p>
                          <div className="mt-2 flex flex-wrap items-baseline gap-3">
                            <span className="text-4xl font-bold tracking-tight tabular-nums text-foreground">
                              {product.price === null ? t.detail.noCurrentPrice : formatPrice(product.price, locale)}
                            </span>
                            {stats && stats.savingsAmount > 0 && (
                              <span className="text-base text-zinc-400 line-through tabular-nums">
                                {formatPrice(stats.maxPrice, locale)}
                              </span>
                            )}
                            {stats && stats.savingsAmount > 0 && (
                              <span className="rounded-lg bg-[var(--deal-drop-soft)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--deal-drop)]">
                                {formatMessage(t.product.saveBadge, {
                                  amount: formatPrice(stats.savingsAmount, locale),
                                })}
                              </span>
                            )}
                          </div>

                          {/* 30-day Buying Verdict Banner */}
                          <div
                            className={`mt-4 rounded-xl border p-3 ${
                              isPositiveVerdict
                                ? 'border-emerald-200/80 bg-[var(--deal-drop-soft)] dark:border-emerald-800/50'
                                : verdict.level === 'high'
                                  ? 'border-orange-200/80 bg-[var(--deal-rise-soft)] dark:border-orange-800/50'
                                  : 'border-[var(--border-subtle)] bg-surface-muted/60'
                            }`}
                          >
                            <div
                              className={`flex items-center gap-1.5 text-xs font-bold ${
                                isPositiveVerdict
                                  ? 'text-[var(--deal-drop)]'
                                  : verdict.level === 'high'
                                    ? 'text-[var(--deal-rise)]'
                                    : 'text-foreground'
                              }`}
                            >
                              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>{verdictTitle}</span>
                            </div>
                            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                              {verdictDesc}
                            </p>
                          </div>

                          {bestOffer && bestOffer.price !== null && (
                            <div className="mt-4">
                              {bestOfferUrl ? (
                                <Button asChild size="lg" className="w-full">
                                  <a
                                    href={bestOfferUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <span>
                                      {formatMessage(t.detail.buyAtMerchant, {
                                        merchant: bestOffer.merchant,
                                        price: formatPrice(
                                          bestOffer.price,
                                          locale,
                                          bestOffer.currency,
                                        ),
                                      })}
                                    </span>
                                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                                  </a>
                                </Button>
                              ) : (
                                <p className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                                  <Store className="h-3.5 w-3.5 text-[var(--brand)]" aria-hidden="true" />
                                  <span>
                                    {t.detail.bestOfferTag}:{' '}
                                    <strong className="font-semibold text-foreground">
                                      {bestOffer.merchant}
                                    </strong>
                                  </span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="pt-5">
                          <h2 className="text-base font-bold text-foreground">
                            {t.detail.alertBoxTitle}
                          </h2>
                          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                            {t.detail.alertBoxSubtitle}
                          </p>

                          <div className="mt-4">
                            <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                              {t.detail.quickTargetsLabel}
                            </span>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {[5, 10, 20].map((pct) => (
                                <button
                                  key={pct}
                                  disabled={product.price === null}
                                  type="button"
                                  onClick={() => applyQuickDiscount(pct)}
                                  className="cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-surface-muted/70 px-3 py-1.5 text-xs font-semibold tabular-nums text-foreground transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
                                >
                                  -{pct}%
                                </button>
                              ))}
                            </div>
                          </div>

                          <form onSubmit={handleAlertSubmit} className="mt-4 space-y-3.5">
                            <div>
                              <label
                                htmlFor={emailId}
                                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                              >
                                {t.alertModal.emailLabel}
                              </label>
                              <Input
                                id={emailId}
                                type="email"
                                required
                                autoComplete="email"
                                placeholder={t.alertModal.emailPlaceholder}
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={targetId}
                                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                              >
                                {t.alertModal.targetLabel}
                              </label>
                              <Input
                                id={targetId}
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder={t.alertModal.targetPlaceholder}
                                value={targetPrice}
                                onChange={(event) => setTargetPrice(event.target.value)}
                              />
                            </div>

                            {alertMessage && (
                              <p
                                className={`flex items-center gap-1.5 text-xs font-medium ${
                                  alertStatus === 'error'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-[var(--deal-drop)]'
                                }`}
                                role={alertStatus === 'error' ? 'alert' : 'status'}
                              >
                                {alertStatus === 'success' && (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                )}
                                <span>{alertMessage}</span>
                              </p>
                            )}

                            <Button
                              type="submit"
                              variant="outline"
                              className="w-full"
                              size="lg"
                              disabled={alertStatus === 'loading'}
                            >
                              <Bell className="h-4 w-4" aria-hidden="true" />
                              {alertStatus === 'loading'
                                ? t.alertModal.saving
                                : t.alertModal.submit}
                            </Button>
                          </form>
                        </div>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
            </div>

            {/* Clickable Merchant Offers Comparison Cards */}
            <Card>
              <CardContent className="p-6">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      {t.detail.offersTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {t.detail.offersSubtitle}
                    </p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/dashboard">
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>{t.detail.backToCatalog}</span>
                    </Link>
                  </Button>
                </div>

                {product.offers.length === 0 ? (
                  <p className="mt-5 rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    {t.detail.noOffers}
                  </p>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {product.offers.map((offer) => {
                      const safeUrl = offer.inStock && offer.priceIsFresh ? sanitizeHttpUrl(offer.url) : null;
                      const isBest = offer.id === product.bestOfferId;
                      const diff =
                        offer.priceIsFresh && offer.inStock && product.price !== null && offer.price !== null && offer.price > product.price
                          ? offer.price - product.price
                          : 0;

                      const cardClass = `flex flex-col justify-between rounded-2xl border p-4 transition-all ${
                        !offer.inStock
                          ? 'border-[var(--border-subtle)] bg-surface-muted/25 opacity-75'
                          : isBest
                            ? 'border-emerald-300 bg-[var(--deal-drop-soft)]/50 dark:border-emerald-800/70'
                            : 'border-[var(--border-subtle)] bg-surface-muted/40'
                      } ${
                        safeUrl
                          ? 'cursor-pointer hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]'
                          : ''
                      }`;

                      const inner = (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-surface-default text-zinc-600 dark:text-zinc-300">
                                <Store className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="truncate">{offer.merchant}</span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {!offer.inStock ? (
                                <Badge variant="warning">{t.detail.outOfStock}</Badge>
                              ) : !offer.priceIsFresh ? (
                                <Badge variant="neutral">{t.detail.noCurrentPrice}</Badge>
                              ) : isBest ? (
                                <Badge variant="success">{t.detail.bestOfferTag}</Badge>
                              ) : diff > 0 ? (
                                <span className="text-xs font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
                                  +{formatPrice(diff, locale, offer.currency)}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-4 flex items-end justify-between gap-3">
                            <div>
                              <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
                                {offer.price !== null
                                  ? formatPrice(offer.price, locale, offer.currency)
                                  : t.detail.unavailablePrice}
                              </p>
                              <p className="mt-1 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                                {offer.inStock && offer.priceIsFresh
                                  ? `${t.detail.inStock} · ${formatMessage(t.detail.verifiedOn, {
                                      date: formatShortDate(offer.lastSeenAt, locale),
                                    })}`
                                  : formatMessage(t.detail.verifiedOn, {
                                      date: formatShortDate(offer.lastSeenAt, locale),
                                    })}
                              </p>
                            </div>

                            {safeUrl ? (
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                                  isBest
                                    ? 'bg-[var(--brand)] text-white'
                                    : 'border border-[var(--border-subtle)] bg-surface-default text-foreground'
                                }`}
                              >
                                <span>{t.detail.openOffer}</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            ) : (
                              <span className="text-xs text-zinc-400">
                                {t.detail.noLink}
                              </span>
                            )}
                          </div>
                        </>
                      );

                      return safeUrl ? (
                        <a
                          key={offer.id}
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cardClass}
                        >
                          {inner}
                        </a>
                      ) : (
                        <div key={offer.id} className={cardClass}>
                          {inner}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
