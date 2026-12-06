import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, ChevronDown, Heart, Search, SlidersHorizontal, TrendingDown, X } from 'lucide-react';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { FeedbackPanel } from '@/components/ui/feedback-panel';
import { ProductCard } from '@/components/dashboard/product-card';
import { fetchProducts } from '@/services/product-service';
import { API_BASE_URL } from '@/lib/api-config';
import { formatMessage } from '@/lib/i18n';
import { useTranslations, useUIStore } from '@/stores/ui-store';

type SortOption = 'featured' | 'drop' | 'price-asc' | 'price-desc';

function SkeletonCard() {
  return (
    <Card className="animate-pulse">
      <CardContent className="p-5">
        <div className="flex justify-between">
          <div className="h-5 w-20 rounded-full bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-5 w-14 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="mt-4 h-5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-3 h-7 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-4 h-28 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800/70" />
        <div className="mt-4 flex gap-2">
          <div className="h-9 flex-1 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </CardContent>
    </Card>
  );
}

const gridClassName = 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3';
/** Fills rows of one, two and three cards. */
const PAGE_SIZE = 12;

export function ProductDashboard() {
  const { t } = useTranslations();
  const watchlistIds = useUIStore((s) => s.watchlistIds);
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') ?? '';
  const urlCategory = searchParams.get('category') ?? '';
  const urlPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [dropsOnly, setDropsOnly] = useState(false);
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [sortOpen, setSortOpen] = useState(false);
  const [knownCategories, setKnownCategories] = useState<string[]>([]);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const sortButtonId = useId();
  const sortListboxId = useId();

  useEffect(() => {
    if (!sortOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!sortMenuRef.current?.contains(event.target as Node)) {
        setSortOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSortOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sortOpen]);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  // One request once typing pauses, not one per key
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  useEffect(() => {
    if (debouncedSearch === urlSearch) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debouncedSearch) {
          next.set('search', debouncedSearch);
        } else {
          next.delete('search');
        }
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, urlSearch, setSearchParams]);

  const {
    data,
    isLoading,
    isError,
    isPlaceholderData,
    refetch,
  } = useQuery({
    queryKey: ['products', urlSearch, urlCategory, urlPage],
    queryFn: () =>
      fetchProducts({
        search: urlSearch,
        category: urlCategory || undefined,
        page: urlPage,
        limit: PAGE_SIZE,
      }),
    // The current cards stay on screen while the next ones load
    placeholderData: keepPreviousData,
  });

  const products = data?.products;

  useEffect(() => {
    if (!products || products.length === 0) return;
    setKnownCategories((prev) => {
      const merged = new Set(prev);
      for (const product of products) {
        if (product.category) merged.add(product.category);
      }
      if (urlCategory) merged.add(urlCategory);
      const next = Array.from(merged).sort((a, b) => a.localeCompare(b));
      if (next.length === prev.length && next.every((item, idx) => item === prev[idx])) {
        return prev;
      }
      return next;
    });
  }, [products, urlCategory]);

  const visibleProducts = useMemo(() => {
    if (!products) return [];
    const filtered = products.filter((item) => {
      if (dropsOnly && (item.price === null || item.trend >= 0)) return false;
      if (watchlistOnly && !watchlistIds.includes(item.id)) return false;
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'drop') {
      sorted.sort((a, b) => a.trend - b.trend);
    } else if (sortBy === 'price-asc' || sortBy === 'price-desc') {
      const direction = sortBy === 'price-asc' ? 1 : -1;
      sorted.sort((a, b) => {
        if (a.price === null) return b.price === null ? 0 : 1;
        if (b.price === null) return -1;
        return direction * (a.price - b.price);
      });
    }
    return sorted;
  }, [products, dropsOnly, watchlistOnly, watchlistIds, sortBy]);

  const totalCount = data?.pagination?.total ?? products?.length ?? 0;
  const totalPages = data?.pagination?.totalPages ?? 1;
  const dropsInPage = products?.filter((item) => item.price !== null && item.trend < 0).length ?? 0;
  const usingMockData = data?.source === 'mock';

  const setCategory = (category: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (category) {
        next.set('category', category);
      } else {
        next.delete('category');
      }
      next.delete('page');
      return next;
    });
  };

  const setPage = (nextPage: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextPage <= 1) {
        next.delete('page');
      } else {
        next.set('page', String(nextPage));
      }
      return next;
    });
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setDropsOnly(false);
    setWatchlistOnly(false);
    setSortBy('featured');
    setSearchParams({});
  };

  if (isLoading) {
    return (
      <div>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="h-8 w-64 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-2 h-4 w-80 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
          <div className="h-10 w-72 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className={gridClassName}>
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <SkeletonCard key={item} />
          ))}
        </div>
      </div>
    );
  }

  const hasActiveFilters = Boolean(urlSearch || urlCategory || dropsOnly || watchlistOnly);

  const sortOptions: Array<{ value: SortOption; label: string }> = [
    { value: 'featured', label: t.dashboard.sortFeatured },
    { value: 'drop', label: t.dashboard.sortDrop },
    { value: 'price-asc', label: t.dashboard.sortPriceAsc },
    { value: 'price-desc', label: t.dashboard.sortPriceDesc },
  ];
  const activeSortLabel =
    sortOptions.find((option) => option.value === sortBy)?.label ??
    t.dashboard.sortFeatured;

  return (
    <div className="min-w-0">
      {/* Single clean page header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t.dashboard.title}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            {t.dashboard.subtitle}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[var(--border-subtle)] bg-surface-default px-3 py-1 font-medium tabular-nums text-foreground">
              {formatMessage(t.dashboard.totalTracked, { count: totalCount })}
            </span>
            {dropsInPage > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--deal-drop-soft)] px-3 py-1 font-semibold tabular-nums text-[var(--deal-drop)]">
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                {formatMessage(t.dashboard.dropsCount, { count: dropsInPage })}
              </span>
            )}
          </div>
        </div>

        <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t.dashboard.backHome}</span>
          </Link>
        </Button>
      </div>

      {/* AliExpress-inspired Filter & Control Bar */}
      <div className="mb-6 rounded-2xl border border-[var(--border-subtle)] bg-surface-default p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <label htmlFor="product-search" className="sr-only">
              {t.dashboard.searchPlaceholder}
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              id="product-search"
              type="search"
              maxLength={100}
              placeholder={t.dashboard.searchPlaceholder}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-10 pr-10"
              aria-label={t.dashboard.searchPlaceholder}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                aria-label={t.dashboard.clearSearch}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDropsOnly((prev) => !prev)}
              aria-pressed={dropsOnly}
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                dropsOnly
                  ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'border-[var(--border-subtle)] bg-surface-default text-zinc-700 hover:bg-surface-muted dark:text-zinc-300'
              }`}
            >
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.categories.dropsOnly}</span>
            </button>

            <button
              type="button"
              onClick={() => setWatchlistOnly((prev) => !prev)}
              aria-pressed={watchlistOnly}
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                watchlistOnly
                  ? 'border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'border-[var(--border-subtle)] bg-surface-default text-zinc-700 hover:bg-surface-muted dark:text-zinc-300'
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${watchlistOnly ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>
                {formatMessage(t.categories.watchlistOnly, {
                  count: watchlistIds.length,
                })}
              </span>
            </button>

            <div className="flex items-center gap-2" ref={sortMenuRef}>
              <SlidersHorizontal
                className="h-4 w-4 text-zinc-400"
                aria-hidden="true"
              />
              <div className="relative">
                <button
                  id={sortButtonId}
                  type="button"
                  aria-label={t.dashboard.sortLabel}
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                  aria-controls={sortListboxId}
                  onClick={() => setSortOpen((prev) => !prev)}
                  className="inline-flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-surface-default px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
                >
                  <span>{activeSortLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-150 ${sortOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {sortOpen && (
                  <ul
                    id={sortListboxId}
                    role="listbox"
                    aria-labelledby={sortButtonId}
                    className="absolute right-0 z-30 mt-1.5 min-w-[180px] rounded-xl border border-[var(--border-subtle)] bg-surface-default p-1 shadow-lg"
                  >
                    {sortOptions.map((option) => {
                      const selected = option.value === sortBy;
                      return (
                        <li
                          key={option.value}
                          role="option"
                          aria-selected={selected}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSortBy(option.value);
                              setSortOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                              selected
                                ? 'bg-[var(--brand-soft)] font-semibold text-[var(--brand)]'
                                : 'text-foreground hover:bg-surface-muted'
                            }`}
                          >
                            <span>{option.label}</span>
                            {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        {knownCategories.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3.5">
            <button
              type="button"
              onClick={() => setCategory('')}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                !urlCategory
                  ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                  : 'border-[var(--border-subtle)] bg-surface-muted/60 text-zinc-600 hover:border-zinc-300 hover:text-foreground dark:text-zinc-300'
              }`}
            >
              {t.categories.all}
            </button>
            {knownCategories.map((category) => {
              const active = urlCategory.toLowerCase() === category.toLowerCase();
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setCategory(active ? '' : category)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ${
                    active
                      ? 'border-[var(--brand)] bg-[var(--brand)] text-white'
                      : 'border-[var(--border-subtle)] bg-surface-muted/60 text-zinc-600 hover:border-zinc-300 hover:text-foreground dark:text-zinc-300'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {usingMockData && (
        <p
          className="mb-5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-center text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
          role="status"
        >
          {t.dashboard.demoNoticePrefix}{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-black/30">
            {API_BASE_URL}
          </code>{' '}
          {t.dashboard.demoNoticeMiddle}{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono dark:bg-black/30">
            npm run db:seed
          </code>{' '}
          {t.dashboard.demoNoticeSuffix}
        </p>
      )}

      {isError ? (
        // The search field stays usable: another query may succeed
        <FeedbackPanel
          variant="error"
          title={t.dashboard.errorTitle}
          description={t.dashboard.errorDescription}
          actionLabel={t.dashboard.retry}
          onAction={() => refetch()}
        />
      ) : visibleProducts.length === 0 ? (
        <FeedbackPanel
          variant="empty"
          title={
            hasActiveFilters
              ? t.dashboard.emptySearchTitle
              : t.dashboard.emptyCatalogTitle
          }
          description={
            hasActiveFilters ? t.dashboard.emptySearchDescription : undefined
          }
          icon={Search}
          actionLabel={hasActiveFilters ? t.dashboard.clearFilters : undefined}
          onAction={hasActiveFilters ? clearAllFilters : undefined}
        />
      ) : (
        <div
          className={`${gridClassName} ${isPlaceholderData ? 'opacity-60' : ''}`}
          aria-busy={isPlaceholderData}
        >
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Product pages"
          className="mt-8 flex items-center justify-center gap-4"
        >
          <Button
            variant="outline"
            className="min-h-11"
            disabled={urlPage <= 1}
            onClick={() => setPage(urlPage - 1)}
          >
            {t.dashboard.previous}
          </Button>
          <p
            className="text-sm font-medium tabular-nums text-zinc-600 dark:text-zinc-400"
            aria-live="polite"
          >
            {formatMessage(t.dashboard.pageOf, {
              page: urlPage,
              total: totalPages,
            })}
          </p>
          <Button
            variant="outline"
            className="min-h-11"
            disabled={urlPage >= totalPages || isPlaceholderData}
            onClick={() => setPage(urlPage + 1)}
          >
            {t.dashboard.next}
          </Button>
        </nav>
      )}
    </div>
  );
}
