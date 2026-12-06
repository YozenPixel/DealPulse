import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sun, Moon, Search, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useTranslations, useUIStore } from '@/stores/ui-store';

function BrandMark() {
  return (
    <span
      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand)] text-white shadow-xs"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M3 15l5-5 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16 6h4v4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function ThemeToggle() {
  const theme = useUIStore((s) => s.theme);
  const toggleTheme = useUIStore((s) => s.toggleTheme);
  const { t } = useTranslations();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleTheme}
      className="h-9 w-9 px-0"
      aria-label={theme === 'light' ? t.nav.switchToDark : t.nav.switchToLight}
    >
      {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </Button>
  );
}

function LanguageToggle() {
  const lang = useUIStore((s) => s.lang);
  const toggleLanguage = useUIStore((s) => s.toggleLanguage);
  const { t } = useTranslations();

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={toggleLanguage}
      aria-label={t.nav.switchLanguage}
      className="h-9 gap-1.5 rounded-full px-3 text-xs font-semibold uppercase"
    >
      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{lang}</span>
    </Button>
  );
}

const linkClassName =
  (spacing: string) =>
  ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2',
      spacing,
      isActive
        ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
        : 'text-zinc-600 hover:bg-surface-muted hover:text-foreground dark:text-zinc-300',
    );

export function Navbar() {
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const toggleMobileMenu = useUIStore((s) => s.toggleMobileMenu);
  const { t } = useTranslations();

  const navigate = useNavigate();
  const location = useLocation();
  const [headerSearch, setHeaderSearch] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuId = useId();
  const searchInputId = useId();
  const mobileSearchInputId = useId();

  const navLinks = [
    { label: t.nav.home, to: '/' },
    { label: t.nav.deals, to: '/dashboard' },
  ];

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setHeaderSearch(params.get('search') ?? '');
  }, [location.search]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const firstLink = mobileMenuRef.current?.querySelector('a');
    firstLink?.focus();
  }, [mobileMenuOpen]);

  const handleLinkClick = () => setMobileMenuOpen(false);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = headerSearch.trim();
    const params = new URLSearchParams(
      location.pathname === '/dashboard' ? location.search : '',
    );
    if (trimmed) {
      params.set('search', trimmed);
    } else {
      params.delete('search');
    }
    params.delete('page');
    const query = params.toString();
    navigate(query ? `/dashboard?${query}` : '/dashboard');
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-surface-default/95 backdrop-blur-md transition-shadow duration-200',
        isScrolled
          ? 'border-[var(--border-subtle)] shadow-[0_4px_20px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.35)]'
          : 'border-[var(--border-subtle)]',
      )}
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg text-lg font-bold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
        >
          <BrandMark />
          <span>DealPulse</span>
        </Link>

        {/* AliExpress-inspired pill search bar */}
        <form
          onSubmit={handleSearchSubmit}
          role="search"
          className="hidden max-w-xl flex-1 md:flex"
        >
          <label htmlFor={searchInputId} className="sr-only">
            {t.nav.searchPlaceholder}
          </label>
          <div className="flex h-10 w-full items-center rounded-full border border-[var(--border-subtle)] bg-surface-muted/70 pl-4 pr-1 transition-colors focus-within:border-[var(--brand)] focus-within:bg-surface-default">
            <input
              id={searchInputId}
              type="search"
              maxLength={100}
              value={headerSearch}
              onChange={(event) => setHeaderSearch(event.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="min-w-0 w-full bg-transparent text-sm text-foreground placeholder:text-zinc-400 focus:outline-none dark:placeholder:text-zinc-500"
            />
            {headerSearch && (
              <button
                type="button"
                onClick={() => setHeaderSearch('')}
                aria-label={t.dashboard.clearSearch}
                className="mr-1 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-200/60 hover:text-foreground dark:hover:bg-zinc-800"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              aria-label={t.nav.searchButton}
              className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] focus-visible:ring-offset-2"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">{t.nav.searchButton}</span>
            </button>
          </div>
        </form>

        <div className="hidden items-center gap-1.5 sm:flex">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={linkClassName('py-2')}
            >
              {link.label}
            </NavLink>
          ))}
          <LanguageToggle />
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-1.5 sm:hidden">
          <LanguageToggle />
          <ThemeToggle />
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="sm"
            onClick={toggleMobileMenu}
            aria-label={mobileMenuOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuId}
            className="h-9 w-9 px-0"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </nav>

      {/* Mobile search bar always reachable below header on < md */}
      <div className="border-t border-[var(--border-subtle)] px-4 py-2 md:hidden">
        <form onSubmit={handleSearchSubmit} role="search" className="flex items-center">
          <label htmlFor={mobileSearchInputId} className="sr-only">
            {t.nav.searchPlaceholder}
          </label>
          <div className="flex h-9 w-full items-center rounded-full border border-[var(--border-subtle)] bg-surface-muted/70 pl-3.5 pr-1 focus-within:border-[var(--brand)] focus-within:bg-surface-default">
            <input
              id={mobileSearchInputId}
              type="search"
              maxLength={100}
              value={headerSearch}
              onChange={(event) => setHeaderSearch(event.target.value)}
              placeholder={t.nav.searchPlaceholder}
              className="min-w-0 w-full bg-transparent text-sm text-foreground placeholder:text-zinc-400 focus:outline-none dark:placeholder:text-zinc-500"
            />
            <button
              type="submit"
              aria-label={t.nav.searchButton}
              className="flex h-7 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--brand)] text-white"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>

      <div
        id={mobileMenuId}
        ref={mobileMenuRef}
        className={cn(
          'overflow-hidden transition-all duration-200 ease-out sm:hidden',
          mobileMenuOpen ? 'max-h-64' : 'max-h-0',
        )}
        aria-hidden={!mobileMenuOpen}
      >
        <div className="space-y-1 border-t border-[var(--border-subtle)] px-4 pb-4 pt-2">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              onClick={handleLinkClick}
              tabIndex={mobileMenuOpen ? 0 : -1}
              className={linkClassName('block py-2.5')}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </div>
    </header>
  );
}
