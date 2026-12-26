import type { Metadata } from 'next';

import type { Language } from '@/content/types';

export const LOCALE_HEADER = 'x-kira-locale';

export function parseLocaleHeader(value: string | null): Language {
  if (value === 'ar') return 'ar';
  if (value === 'en') return 'en';
  return 'en';
}

export function localeFromPathname(pathname: string): Language {
  return pathname === '/ar' || pathname.startsWith('/ar/') ? 'ar' : 'en';
}

export function stripLocalePrefix(pathname: string): string {
  if (pathname === '/ar' || pathname === '/ar/') return '/';
  if (pathname.startsWith('/ar/')) return pathname.slice(3);
  return pathname || '/';
}

export function localizePath(pathname: string, locale: Language): string {
  const hashIndex = pathname.indexOf('#');
  const basePath = hashIndex === -1 ? pathname : pathname.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : pathname.slice(hashIndex);
  const stripped = stripLocalePrefix(basePath || '/');
  const normalized = stripped.startsWith('/') ? stripped : `/${stripped}`;

  let localized: string;
  if (locale === 'ar') {
    localized = normalized === '/' ? '/ar/' : `/ar${normalized}`;
  } else {
    localized = normalized;
  }

  return `${localized}${hash}`;
}

export function buildAlternates(englishPath: string, locale: Language): NonNullable<Metadata['alternates']> {
  const normalizedEn = englishPath === '' || englishPath === '/'
    ? '/'
    : `${englishPath.startsWith('/') ? englishPath : `/${englishPath}`}`.replace(/\/?$/, '/');
  const normalizedAr = normalizedEn === '/' ? '/ar/' : `/ar${normalizedEn}`;

  return {
    canonical: locale === 'ar' ? normalizedAr : normalizedEn,
    languages: {
      en: normalizedEn,
      ar: normalizedAr,
      'x-default': normalizedEn,
    },
  };
}
