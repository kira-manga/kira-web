'use client';

import { useSyncExternalStore } from 'react';

import { GlobeIcon, MoonIcon, SunIcon } from '@/components/ui/icons';
import { useRouteLocale } from '@/components/ui/locale-context';
import { liveAppScreenSources, media, type AppScreenKey } from '@/content/media';
import { siteCopy } from '@/content/site';
import type { Language, Theme } from '@/content/types';
import { localizePath } from '@/lib/locale';

interface Preferences {
  theme: Theme;
  language: Language;
}

const defaultPreferences: Preferences = { theme: 'dark', language: 'en' };
const preferenceEvent = 'kira:preferences';

function readPreferences(): Preferences {
  if (typeof document === 'undefined') return defaultPreferences;
  return {
    theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
    language: document.documentElement.dataset.lang === 'ar' ? 'ar' : 'en',
  };
}

function applyPreferences(next: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = next.theme;
  root.dataset.lang = next.language;
  root.lang = next.language;
  root.dir = next.language === 'ar' ? 'rtl' : 'ltr';
  root.style.setProperty('--live-app-screen', `url("${liveAppScreenSources[`${next.language}-${next.theme}`]}")`);
  try {
    localStorage.setItem('kira-theme', next.theme);
    localStorage.setItem('kira-language', next.language);
  } catch {
    /* ignore unavailable storage */
  }
  window.dispatchEvent(new CustomEvent(preferenceEvent, { detail: next }));
}

function preferenceSnapshot() {
  const { theme, language } = readPreferences();
  return `${theme}:${language}` as const;
}

function subscribePreferences(onStoreChange: () => void) {
  window.addEventListener(preferenceEvent, onStoreChange);
  return () => window.removeEventListener(preferenceEvent, onStoreChange);
}

function subscribeHydration() {
  return () => {};
}

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribeHydration, () => true, () => false);
}

export function useKiraPreferences() {
  const ssrLocale = useRouteLocale();
  const snapshot = useSyncExternalStore(
    subscribePreferences,
    preferenceSnapshot,
    () => `dark:${ssrLocale}` as const,
  );
  const [theme, language] = snapshot.split(':') as [Theme, Language];
  const preferences = { theme, language };

  const update = (next: Preferences) => {
    applyPreferences(next);
  };

  return { preferences, update };
}

export function PreferenceControls({ compact = false }: { compact?: boolean }) {
  const { preferences, update } = useKiraPreferences();
  const isDark = preferences.theme === 'dark';
  const isArabic = preferences.language === 'ar';

  const handleLanguageToggle = () => {
    const nextLanguage: Language = isArabic ? 'en' : 'ar';
    if (typeof window === 'undefined') {
      update({ ...preferences, language: nextLanguage });
      return;
    }
    try {
      localStorage.setItem('kira-theme', preferences.theme);
      localStorage.setItem('kira-language', nextLanguage);
    } catch {
      /* ignore unavailable storage */
    }
    const nextPath = localizePath(window.location.pathname, nextLanguage);
    const params = new URLSearchParams(window.location.search);
    params.delete('lang');
    if (params.has('theme')) {
      params.set('theme', preferences.theme);
    }
    const query = params.toString();
    const nextUrl = `${nextPath}${query ? `?${query}` : ''}${window.location.hash}`;
    window.location.assign(nextUrl);
  };

  return (
    <div className={compact ? 'preferenceControls preferenceControlsCompact' : 'preferenceControls'}>
      <button
        type="button"
        aria-label={(isDark ? siteCopy.preferences.useLightTheme : siteCopy.preferences.useDarkTheme)[preferences.language]}
        onClick={() => update({ ...preferences, theme: isDark ? 'light' : 'dark' })}
      >
        <span className="themeIcon themeIconMoon"><MoonIcon /></span>
        <span className="themeIcon themeIconSun"><SunIcon /></span>
      </button>
      <button
        type="button"
        className="languageToggle"
        aria-label={(isArabic ? siteCopy.preferences.switchToEnglish : siteCopy.preferences.switchToArabic)[preferences.language]}
        onClick={handleLanguageToggle}
      >
        <GlobeIcon /><span>{isArabic ? siteCopy.preferences.languageToggle.english : siteCopy.preferences.languageToggle.arabic}</span>
      </button>
    </div>
  );
}

export function LiveAppScreen({ eager = false }: { eager?: boolean }) {
  const { preferences } = useKiraPreferences();

  return (
    <span
      className={eager ? 'liveAppScreen liveAppScreenEager' : 'liveAppScreen'}
      role="img"
      aria-label={siteCopy.preferences.liveScreenAlt[preferences.language]}
    />
  );
}

export function AppScreen({
  screen,
  eager = false,
  load = true,
}: {
  screen: AppScreenKey;
  eager?: boolean;
  load?: boolean;
}) {
  const { preferences } = useKiraPreferences();
  const hydrated = useHydrated();
  const asset = media.appScreens[screen];
  const source = asset.variants[`${preferences.language}-${preferences.theme}`];

  if (eager) {
    return (
      <span
        className="liveAppScreen liveAppScreenEager appScreenEager"
        data-screen={screen}
        role="img"
        aria-label={asset.alt[preferences.language]}
      />
    );
  }

  return (
    <span
      className="liveAppScreen appScreenSlot"
      role="img"
      aria-label={asset.alt[preferences.language]}
    >
      {hydrated && load ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="appScreenImg"
          src={source}
          alt=""
          aria-hidden="true"
          width={asset.width}
          height={asset.height}
          loading="lazy"
          decoding="async"
        />
      ) : null}
    </span>
  );
}
