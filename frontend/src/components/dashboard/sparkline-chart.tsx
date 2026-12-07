import { useId, useState } from 'react';
import type { PricePoint } from '@dealpulse/contracts';
import { formatMessage } from '@/lib/i18n';
import { formatPrice, formatShortDate, formatTrend } from '@/lib/format';
import { useTranslations } from '@/stores/ui-store';

interface SparklineChartProps {
  data: PricePoint[];
  trend: number;
  productName: string;
  variant?: 'compact' | 'detailed';
}

export function SparklineChart({
  data,
  trend,
  productName,
  variant = 'compact',
}: SparklineChartProps) {
  const { locale, t } = useTranslations();
  const gradientId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div
        className={
          variant === 'detailed'
            ? 'flex h-64 w-full items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] text-sm text-zinc-400'
            : 'mt-3 flex h-[128px] w-full items-center justify-center rounded-xl bg-surface-muted/60 text-xs text-zinc-400'
        }
      >
        {t.product.noPriceData}
      </div>
    );
  }

  const prices = data.map((point) => point.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avg = prices.reduce((sum, p) => sum + p, 0) / prices.length;
  const range = max - min || 1;

  const width = variant === 'detailed' ? 560 : 300;
  const height = variant === 'detailed' ? 210 : 108;
  const padX = variant === 'detailed' ? 14 : 10;
  const padY = variant === 'detailed' ? 18 : 12;

  const coords = data.map((point, index) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (index / (data.length - 1)) * (width - padX * 2);
    const y =
      max === min
        ? height / 2
        : height - padY - ((point.price - min) / range) * (height - padY * 2);
    return { x, y, point };
  });

  const polylinePoints = coords.map(({ x, y }) => `${x},${y}`).join(' ');
  const firstCoord = coords[0];
  const lastCoord = coords[coords.length - 1];
  const areaPath =
    coords.length > 1
      ? `M ${firstCoord.x},${height - padY} L ${coords
          .map(({ x, y }) => `${x},${y}`)
          .join(' L ')} L ${lastCoord.x},${height - padY} Z`
      : '';

  const strokeColor =
    trend < 0
      ? 'var(--deal-drop)'
      : trend > 0
        ? 'var(--deal-rise)'
        : '#64748b';

  const trendText =
    trend < 0
      ? t.product.trendDrop
      : trend > 0
        ? t.product.trendRise
        : t.product.trendStable;

  const summary = `${productName} — ${formatTrend(trend)} (${trendText}), ${formatMessage(t.product.pointsCount, { count: data.length })}`;
  const inspected = activeIndex !== null ? coords[activeIndex] : lastCoord;

  const handlePointerMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (coords.length <= 1) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((event.clientX - rect.left) / rect.width) * width;
    let closestIdx = 0;
    let bestDist = Infinity;
    coords.forEach((coord, idx) => {
      const dist = Math.abs(coord.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closestIdx = idx;
      }
    });
    setActiveIndex(closestIdx);
  };

  return (
    <div className={variant === 'detailed' ? 'w-full min-w-0' : 'mt-3 w-full min-w-0'}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="truncate font-medium tabular-nums">
          {formatShortDate(inspected.point.date, locale)} ·{' '}
          <strong className="font-semibold text-foreground">
            {formatPrice(inspected.point.price, locale)}
          </strong>
        </span>
        {variant === 'compact' && (
          <span className="tabular-nums text-[11px]">
            {t.product.minLabel} {formatPrice(min, locale)} · {t.product.maxLabel}{' '}
            {formatPrice(max, locale)}
          </span>
        )}
      </div>

      <div
        className={
          variant === 'detailed'
            ? 'rounded-2xl border border-[var(--border-subtle)] bg-surface-muted/40 p-3 sm:p-4'
            : 'rounded-xl bg-surface-muted/50 p-2'
        }
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className={variant === 'detailed' ? 'h-56 w-full' : 'h-24 w-full'}
          role="img"
          aria-label={summary}
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {variant === 'detailed' && (
            <>
              <line
                x1={padX}
                y1={padY}
                x2={width - padX}
                y2={padY}
                stroke="currentColor"
                className="text-zinc-200 dark:text-zinc-800"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={height / 2}
                x2={width - padX}
                y2={height / 2}
                stroke="currentColor"
                className="text-zinc-200 dark:text-zinc-800"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <line
                x1={padX}
                y1={height - padY}
                x2={width - padX}
                y2={height - padY}
                stroke="currentColor"
                className="text-zinc-200 dark:text-zinc-800"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            </>
          )}

          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}

          {coords.length > 1 && (
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth={variant === 'detailed' ? '2.5' : '2.2'}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              points={polylinePoints}
            />
          )}

          {activeIndex !== null && (
            <line
              x1={inspected.x}
              y1={padY / 2}
              x2={inspected.x}
              y2={height - padY / 2}
              stroke={strokeColor}
              strokeOpacity="0.35"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />
          )}

          <circle
            cx={inspected.x}
            cy={inspected.y}
            r={variant === 'detailed' ? 5 : 4}
            fill={strokeColor}
            stroke="var(--surface-default)"
            strokeWidth="2"
          />
        </svg>
      </div>

      {variant === 'detailed' && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-surface-default px-3.5 py-2.5 sm:block">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.product.minLabel}</p>
            <p className="text-sm font-bold tabular-nums text-[var(--deal-drop)] sm:mt-0.5">
              {formatPrice(min, locale)}
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-surface-default px-3.5 py-2.5 sm:block">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.product.avgLabel}</p>
            <p className="text-sm font-bold tabular-nums text-foreground sm:mt-0.5">
              {formatPrice(Math.round(avg * 100) / 100, locale)}
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-surface-default px-3.5 py-2.5 sm:block">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t.product.maxLabel}</p>
            <p className="text-sm font-bold tabular-nums text-foreground sm:mt-0.5">
              {formatPrice(max, locale)}
            </p>
          </div>
        </div>
      )}

      <table className="sr-only">
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point, index) => (
            <tr key={`${index}-${point.date}`}>
              <td>{formatShortDate(point.date, locale)}</td>
              <td>{point.price}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
