import { describe, it, expect } from 'vitest';
import {
  computeBuyingVerdict,
  computePriceStats,
  formatPrice,
  formatShortDate,
  formatTrend,
  sanitizeHttpUrl,
  sanitizeImageUrl,
  trendLabel,
} from './format';

describe('format utilities', () => {
  describe('formatPrice', () => {
    it('formats numbers into currency strings', () => {
      const formatted = formatPrice(1899, 'en-IE', 'EUR');
      // Contains the number and currency symbol
      expect(formatted).toMatch(/1,899/);
      expect(formatted).toMatch(/€/);
    });

    it('preserves decimals when non-integer', () => {
      const formatted = formatPrice(19.99, 'en-IE', 'EUR');
      expect(formatted).toMatch(/19\.99/);
    });

    it('handles zero amount', () => {
      const formatted = formatPrice(0, 'en-IE', 'EUR');
      expect(formatted).toMatch(/0/);
    });
  });

  describe('formatTrend', () => {
    it('prepends plus sign for positive trend', () => {
      expect(formatTrend(5)).toBe('+5%');
    });

    it('keeps minus sign for negative trend', () => {
      expect(formatTrend(-12)).toBe('-12%');
    });

    it('handles zero trend', () => {
      expect(formatTrend(0)).toBe('0%');
    });
  });

  describe('trendLabel', () => {
    it('returns "drop" for negative trend', () => {
      expect(trendLabel(-5)).toBe('drop');
    });

    it('returns "rise" for zero or positive trend', () => {
      expect(trendLabel(5)).toBe('rise');
      expect(trendLabel(0)).toBe('rise');
    });
  });

  describe('sanitizeHttpUrl', () => {
    it('allows http and https urls only', () => {
      expect(sanitizeHttpUrl('https://example.com/deal')).toBe('https://example.com/deal');
      expect(sanitizeHttpUrl('javascript:alert(1)')).toBeNull();
      expect(sanitizeHttpUrl(null)).toBeNull();
    });
  });

  describe('computePriceStats', () => {
    it('computes min, max, avg and savings from history', () => {
      const stats = computePriceStats(
        [
          { date: 'Jan', price: 1450 },
          { date: 'Feb', price: 1250 },
          { date: 'Mar', price: 1199 },
        ],
        1199,
      );
      expect(stats.minPrice).toBe(1199);
      expect(stats.maxPrice).toBe(1450);
      expect(stats.savingsAmount).toBe(251);
      expect(stats.peakDiscountPct).toBe(17);
    });
  });

  describe('sanitizeImageUrl', () => {
    it('allows local product image paths and http/https urls', () => {
      expect(sanitizeImageUrl('/images/products/laptop.svg')).toBe(
        '/images/products/laptop.svg',
      );
      expect(sanitizeImageUrl('https://cdn.example.com/p.jpg')).toBe(
        'https://cdn.example.com/p.jpg',
      );
      expect(sanitizeImageUrl('javascript:alert(1)')).toBeNull();
    });
  });

  describe('computeBuyingVerdict', () => {
    const now = Date.UTC(2026, 2, 30);
    it('identifies lowest 30-day price when current price is the minimum below average', () => {
      const verdict = computeBuyingVerdict(
        [
          { date: '2026-01-01T00:00:00Z', price: 100 },
          { date: '2026-03-01T00:00:00Z', price: 280 },
          { date: '2026-03-15T00:00:00Z', price: 240 },
        ],
        240,
        now,
      );
      expect(verdict.level).toBe('lowest');
      expect(verdict.vsAvgPct).toBeLessThan(0);
    });

    it('flags high prices above recent average', () => {
      const verdict = computeBuyingVerdict(
        [
          { date: '2026-03-01T00:00:00Z', price: 320 },
          { date: '2026-03-02T00:00:00Z', price: 335 },
          { date: '2026-03-15T00:00:00Z', price: 349 },
        ],
        349,
        now,
      );
      expect(verdict.level).toBe('high');
      expect(verdict.vsAvgPct).toBeGreaterThan(0);
    });

    it('does not recommend buying without a verified current price', () => {
      expect(computeBuyingVerdict([], null, now).level).toBe('insufficient');
    });
  });

  describe('formatShortDate', () => {
    it('returns a fallback dash for null or invalid dates', () => {
      expect(formatShortDate(null)).toBe('—');
      expect(formatShortDate('not-a-date')).toBe('—');
    });
  });
});
