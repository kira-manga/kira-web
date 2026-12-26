import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import type { CSSProperties, ReactNode } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { LocaleProvider } from '@/components/ui/locale-context';
import { LocalizedText } from '@/components/ui/localized-text';
import { liveAppScreenSources } from '@/content/media';
import { siteConfig, siteCopy } from '@/content/site';
import type { Language } from '@/content/types';
import { NONCE_HEADER, parseNonceHeader } from '@/lib/csp';
import { LOCALE_HEADER, parseLocaleHeader } from '@/lib/locale';

import './globals.css';

const gellix = localFont({
  src: [
    { path: '../assets/fonts/gellix-regular.woff2', weight: '400', style: 'normal' },
    { path: '../assets/fonts/gellix-semibold.woff2', weight: '600', style: 'normal' },
    { path: '../assets/fonts/gellix-bold.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-gellix',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const locale: Language = parseLocaleHeader(requestHeaders.get(LOCALE_HEADER));

  if (locale === 'ar') {
    return {
      metadataBase: new URL(siteConfig.url),
      title: { default: siteConfig.arabicMetadata.title, template: `%s — ${siteConfig.arabicName}` },
      description: siteConfig.arabicMetadata.description,
      applicationName: siteConfig.arabicName,
      robots: { index: true, follow: true },
    };
  }

  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: siteConfig.metadata.title, template: `%s — ${siteConfig.name}` },
    description: siteConfig.metadata.description,
    applicationName: siteConfig.name,
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: siteConfig.themeColor,
  colorScheme: 'dark light',
};

const preferenceScript = `(() => { try {
  const screenSources = ${JSON.stringify(liveAppScreenSources)};
  const params = new URLSearchParams(location.search);
  const requestedTheme = params.get('theme');
  const requestedLanguage = params.get('lang');
  let storedTheme = null;
  let storedLanguage = null;
  try {
    storedTheme = localStorage.getItem('kira-theme');
    storedLanguage = localStorage.getItem('kira-language');
  } catch (_) {}
  const isArabicRoute = location.pathname === '/ar' || location.pathname.startsWith('/ar/');
  const theme = requestedTheme === 'light' || requestedTheme === 'dark'
    ? requestedTheme
    : storedTheme === 'light' || storedTheme === 'dark'
    ? storedTheme
    : (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  const language = requestedLanguage === 'ar' || requestedLanguage === 'en'
    ? requestedLanguage
    : isArabicRoute
    ? 'ar'
    : 'en';
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.lang = language;
  root.lang = language;
  root.dir = language === 'ar' ? 'rtl' : 'ltr';
  root.style.setProperty('--live-app-screen', 'url("' + screenSources[language + '-' + theme] + '")');
} catch (_) {}}
)();`;

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const requestHeaders = await headers();
  const nonce = parseNonceHeader(requestHeaders.get(NONCE_HEADER));
  const locale: Language = parseLocaleHeader(requestHeaders.get(LOCALE_HEADER));
  const isArabic = locale === 'ar';

  return (
    <html
      lang={locale}
      dir={isArabic ? 'rtl' : 'ltr'}
      data-theme="dark"
      data-lang={locale}
      className={gellix.variable}
      style={{ '--live-app-screen': `url("${liveAppScreenSources[`${locale}-dark`]}")` } as CSSProperties}
      suppressHydrationWarning
    >
      <head><script nonce={nonce} dangerouslySetInnerHTML={{ __html: preferenceScript }} /></head>
      <body>
        <LocaleProvider locale={locale}>
          <a className="skipLink" href="#main-content"><LocalizedText en={siteCopy.skipLink.en} ar={siteCopy.skipLink.ar} /></a>
          <SiteHeader locale={locale} />
          <main id="main-content">{children}</main>
          <SiteFooter locale={locale} />
        </LocaleProvider>
      </body>
    </html>
  );
}
