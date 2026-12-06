import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Heart,
  Minus,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { Product } from '@dealpulse/contracts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ProductThumbnail } from '@/components/dashboard/product-thumbnail';
import { SparklineChart } from '@/components/dashboard/sparkline-chart';
import { PriceAlertButton } from '@/components/price-alert-button';
import {
  computeBuyingVerdict,
  computePriceStats,
  formatPrice,
  formatTrend,
} from '@/lib/format';
import { formatMessage } from '@/lib/i18n';
import { useTranslations, useUIStore } from '@/stores/ui-store';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { locale, t } = useTranslations();
  const isSaved = useUIStore((s) => s.watchlistIds.includes(product.id));
  const toggleWatchlist = useUIStore((s) => s.toggleWatchlist);

  const stats = product.price === null ? null : computePriceStats(product.priceHistory, product.price);
  const verdict = computeBuyingVerdict(product.priceHistory, product.price);
  const isDrop = product.trend < 0;
  const isRise = product.trend > 0;

  const verdictLabel =
    verdict.level === 'lowest'
      ? t.verdict.lowestTitle
      : verdict.level === 'good'
        ? formatMessage(t.verdict.goodTitle, { pct: Math.abs(verdict.vsAvgPct) })
        : verdict.level === 'high'
          ? formatMessage(t.verdict.highTitle, { pct: Math.abs(verdict.vsAvgPct) })
          : verdict.level === 'insufficient' ? t.verdict.insufficientTitle : t.verdict.averageTitle;

  return (
    <Card className="group flex min-w-0 flex-col justify-between hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)] dark:hover:border-zinc-700 dark:hover:shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
      <CardContent className="flex min-w-0 flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary" className="max-w-[55%] truncate">
            {product.category}
          </Badge>

          <div className="flex items-center gap-1.5">
            {isDrop ? (
              <Badge variant="brand">
                <TrendingDown className="h-3 w-3" aria-hidden="true" />
                {formatTrend(product.trend)}
              </Badge>
            ) : isRise ? (
              <Badge variant="warning">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />
                {formatTrend(product.trend)}
              </Badge>
            ) : (
              <Badge variant="neutral">
                <Minus className="h-3 w-3" aria-hidden="true" />
                {formatTrend(product.trend)}
              </Badge>
            )}

            <button
              type="button"
              onClick={() => toggleWatchlist(product.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? t.product.removeFavorite : t.product.addFavorite}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                isSaved
                  ? 'border-[var(--brand-soft-border)] bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'border-[var(--border-subtle)] bg-surface-default text-zinc-400 hover:text-[var(--brand)]'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="mt-3 block overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
        >
          <ProductThumbnail
            name={product.name}
            category={product.category}
            imageUrl={product.imageUrl}
            className="h-32 w-full transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>

        <Link
          to={`/products/${product.id}`}
          className="mt-3 block rounded-sm text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
        >
          {product.name}
        </Link>

        <div className="mt-2.5 flex flex-wrap items-baseline gap-2.5">
          <span className="text-2xl font-bold tracking-tight tabular-nums text-foreground">
            {product.price === null ? t.detail.noCurrentPrice : formatPrice(product.price, locale)}
          </span>
          {stats && stats.savingsAmount > 0 && (
            <>
              <span className="text-sm text-zinc-400 line-through tabular-nums dark:text-zinc-500">
                {formatPrice(stats.maxPrice, locale)}
              </span>
              <span className="rounded-md bg-[var(--deal-drop-soft)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--deal-drop)]">
                {formatMessage(t.product.saveBadge, {
                  amount: formatPrice(stats.savingsAmount, locale),
                })}
              </span>
            </>
          )}
        </div>

        <p
          className={`mt-2 inline-flex items-center gap-1.5 text-xs font-medium ${
            verdict.level === 'lowest' || verdict.level === 'good'
              ? 'text-[var(--deal-drop)]'
              : verdict.level === 'high'
                ? 'text-[var(--deal-rise)]'
                : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{verdictLabel}</span>
        </p>

        <SparklineChart
          data={product.priceHistory}
          trend={product.trend}
          productName={product.name}
          variant="compact"
        />

        <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
          <PriceAlertButton
            product={{
              id: product.id,
              name: product.name,
              price: product.price,
            }}
            className="min-w-[140px] flex-1"
          />
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to={`/products/${product.id}`}>
              <span>{t.product.viewDetails}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
