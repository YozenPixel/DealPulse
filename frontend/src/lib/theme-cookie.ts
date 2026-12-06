import type { Language } from '@/lib/i18n';

const THEME_COOKIE_NAME = 'dealpulse-theme';
const LANG_COOKIE_NAME = 'dealpulse-lang';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export type Theme = 'light' | 'dark';

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? ';Secure' : '';
  document.cookie = `${name}=${value};path=/;max-age=${COOKIE_MAX_AGE};SameSite=Lax${secure}`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match?.[2] ?? null;
}

export function setThemeCookie(theme: Theme): void {
  writeCookie(THEME_COOKIE_NAME, theme);
}

export function getThemeCookie(): Theme | null {
  const value = readCookie(THEME_COOKIE_NAME);
  if (value === 'light' || value === 'dark') return value;
  return null;
}

export function setLanguageCookie(lang: Language): void {
  writeCookie(LANG_COOKIE_NAME, lang);
}

export function getLanguageCookie(): Language | null {
  const value = readCookie(LANG_COOKIE_NAME);
  if (value === 'fr' || value === 'en') return value;
  return null;
}
