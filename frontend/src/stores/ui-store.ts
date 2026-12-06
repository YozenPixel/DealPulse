import { create } from 'zustand';
import {
  getLanguageCookie,
  getThemeCookie,
  setLanguageCookie,
  setThemeCookie,
  type Theme,
} from '@/lib/theme-cookie';
import { messages, type Language, type TranslationMessages } from '@/lib/i18n';

const WATCHLIST_STORAGE_KEY = 'dealpulse-watchlist';

function loadInitialWatchlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveWatchlist(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage quota or restricted browsing context
  }
}

interface UIState {
  theme: Theme;
  lang: Language;
  mobileMenuOpen: boolean;
  watchlistIds: string[];
  toggleTheme: () => void;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
  toggleWatchlist: (productId: string) => void;
}

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'light';
  const fromCookie = getThemeCookie();
  if (fromCookie) return fromCookie;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const getInitialLanguage = (): Language => {
  if (typeof window === 'undefined') return 'fr';
  return getLanguageCookie() ?? 'fr';
};

export const useUIStore = create<UIState>((set) => ({
  theme: getInitialTheme(),
  lang: getInitialLanguage(),
  mobileMenuOpen: false,
  watchlistIds: loadInitialWatchlist(),

  // ThemeWatcher applies the class and lang to the document
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'light' ? 'dark' : 'light';
      setThemeCookie(next);
      return { theme: next };
    }),

  setLanguage: (lang) => {
    setLanguageCookie(lang);
    set({ lang });
  },

  toggleLanguage: () =>
    set((state) => {
      const next: Language = state.lang === 'fr' ? 'en' : 'fr';
      setLanguageCookie(next);
      return { lang: next };
    }),

  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),

  toggleWatchlist: (productId) =>
    set((state) => {
      const exists = state.watchlistIds.includes(productId);
      const next = exists
        ? state.watchlistIds.filter((id) => id !== productId)
        : [...state.watchlistIds, productId];
      saveWatchlist(next);
      return { watchlistIds: next };
    }),
}));

export function useTranslations(): {
  lang: Language;
  locale: string;
  t: TranslationMessages;
} {
  const lang = useUIStore((s) => s.lang);
  return {
    lang,
    locale: lang === 'fr' ? 'fr-FR' : 'en-IE',
    t: messages[lang] as TranslationMessages,
  };
}
