import type { PricePoint } from '@dealpulse/contracts';

export function formatPrice(
  amount: number,
  locale = 'fr-FR',
  currency = 'EUR',
): string {
  const isWhole = Number.isInteger(amount);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatTrend(trend: number): string {
  return `${trend > 0 ? '+' : ''}${trend}%`;
}

export function trendLabel(trend: number): string {
  return trend < 0 ? 'drop' : 'rise';
}

export function formatShortDate(iso: string | null, locale = 'fr-FR'): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('/images/')) return url;
  return sanitizeHttpUrl(url);
}

export type BuyingVerdictLevel = 'lowest' | 'good' | 'average' | 'high' | 'insufficient';

export interface BuyingVerdict {
  level: BuyingVerdictLevel;
  vsAvgPct: number;
}

export function computeBuyingVerdict(
  history: PricePoint[],
  currentPrice: number | null,
  now = Date.now(),
): BuyingVerdict {
  const cutoff = now - 30 * 86_400_000;
  const prices = history.filter(({ date }) => {
    const timestamp = Date.parse(date);
    return timestamp >= cutoff && timestamp <= now;
  }).map(({ price }) => price);
  if (prices.length < 2 || currentPrice === null || currentPrice <= 0) {
    return { level: 'insufficient', vsAvgPct: 0 };
  }
  const minPrice = Math.min(...prices);
  const avgPrice = prices.reduce((sum, value) => sum + value, 0) / prices.length;
  const vsAvgPct =
    avgPrice > 0 ? Math.round(((currentPrice - avgPrice) / avgPrice) * 100) : 0;

  if (currentPrice <= minPrice && vsAvgPct < 0) {
    return { level: 'lowest', vsAvgPct };
  }
  if (vsAvgPct <= -3) {
    return { level: 'good', vsAvgPct };
  }
  if (vsAvgPct >= 3) {
    return { level: 'high', vsAvgPct };
  }
  return { level: 'average', vsAvgPct };
}

export interface PriceStats {
  minPrice: number;
  maxPrice: number;
  avgPrice: number;
  peakDiscountPct: number;
  savingsAmount: number;
}

export function computePriceStats(
  history: PricePoint[],
  currentPrice: number,
): PriceStats {
  if (history.length === 0) {
    return {
      minPrice: currentPrice,
      maxPrice: currentPrice,
      avgPrice: currentPrice,
      peakDiscountPct: 0,
      savingsAmount: 0,
    };
  }

  const prices = history.map((point) => point.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const avgPrice = prices.reduce((sum, value) => sum + value, 0) / prices.length;
  const savingsAmount = Math.max(0, maxPrice - currentPrice);
  const peakDiscountPct =
    maxPrice > 0 && savingsAmount > 0
      ? Math.round((savingsAmount / maxPrice) * 100)
      : 0;

  return {
    minPrice,
    maxPrice,
    avgPrice,
    peakDiscountPct,
    savingsAmount,
  };
}
