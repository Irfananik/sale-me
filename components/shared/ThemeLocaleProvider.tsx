'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { PreferredLocale, PreferredTheme } from '@/types';
import { translate, type MessageKey } from '@/lib/i18n';

interface ThemeLocaleContextValue {
  locale: PreferredLocale;
  theme: PreferredTheme;
  setLocale: (locale: PreferredLocale) => void;
  setTheme: (theme: PreferredTheme) => void;
  t: (key: MessageKey) => string;
}

const ThemeLocaleContext = createContext<ThemeLocaleContextValue | null>(null);

function getCookie(name: string): string | null {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

function setCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

function readPreferences(): string {
  const cookieLocale = getCookie('NEXT_LOCALE');
  const locale = cookieLocale === 'ja' ? 'ja' : 'en';
  const storedTheme = localStorage.getItem('sale-me-theme') || getCookie('NEXT_THEME');
  const theme =
    storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system'
      ? storedTheme
      : 'system';
  return `${locale}|${theme}`;
}

function subscribePreferences(onChange: () => void): () => void {
  const handleStorage = () => onChange();
  window.addEventListener('storage', handleStorage);
  window.addEventListener('sale-me-preferences', handleStorage);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('sale-me-preferences', handleStorage);
  };
}

function readServerPreferences(): string {
  return 'en|system';
}

export function ThemeLocaleProvider({ children }: { children: ReactNode }) {
  const preferences = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    readServerPreferences
  );
  const [localeValue, themeValue] = preferences.split('|');
  const locale: PreferredLocale = localeValue === 'ja' ? 'ja' : 'en';
  const theme: PreferredTheme =
    themeValue === 'light' || themeValue === 'dark' ? themeValue : 'system';

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [theme]);

  const signalPreferenceChange = useCallback(() => {
    window.dispatchEvent(new Event('sale-me-preferences'));
  }, []);
  const setLocale = useCallback((value: PreferredLocale) => {
    setCookie('NEXT_LOCALE', value);
    signalPreferenceChange();
  }, [signalPreferenceChange]);
  const setTheme = useCallback((value: PreferredTheme) => {
    localStorage.setItem('sale-me-theme', value);
    setCookie('NEXT_THEME', value);
    signalPreferenceChange();
  }, [signalPreferenceChange]);

  const contextValue = useMemo(
    () => ({
      locale,
      theme,
      setLocale,
      setTheme,
      t: (key: MessageKey) => translate(locale, key),
    }),
    [locale, theme, setLocale, setTheme]
  );

  return <ThemeLocaleContext.Provider value={contextValue}>{children}</ThemeLocaleContext.Provider>;
}

export function useThemeLocale(): ThemeLocaleContextValue {
  const value = useContext(ThemeLocaleContext);
  if (!value) throw new Error('useThemeLocale must be used within ThemeLocaleProvider.');
  return value;
}
