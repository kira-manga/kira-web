import type { Metadata } from 'next';
import { Suspense } from 'react';

import { FeatureGrid } from '@/components/home/feature-grid';
import { FinalCta } from '@/components/home/final-cta';
import { Hero } from '@/components/home/hero';
import { ReaderShowcase } from '@/components/home/reader-showcase';
import { TutorialPreview, TutorialPreviewFallback } from '@/components/home/tutorial-preview';
import { siteConfig } from '@/content/site';
import type { Language } from '@/content/types';
import { buildAlternates } from '@/lib/locale';

export function buildHomeMetadata(locale: Language): Metadata {
  const isArabic = locale === 'ar';
  const copy = isArabic ? siteConfig.arabicMetadata : siteConfig.metadata;
  const siteName = isArabic ? siteConfig.arabicName : siteConfig.name;
  const alternates = buildAlternates('/', locale);

  return {
    title: { absolute: copy.title },
    description: copy.description,
    alternates,
    openGraph: {
      type: 'website',
      locale: isArabic ? 'ar_AR' : 'en_US',
      alternateLocale: isArabic ? ['en_US'] : ['ar_AR'],
      url: isArabic ? '/ar/' : '/',
      siteName,
      title: copy.title,
      description: copy.openGraphDescription,
    },
    twitter: {
      card: 'summary_large_image',
      title: copy.title,
      description: copy.shortDescription,
    },
  };
}

export function HomeView({ locale = 'en' }: { locale?: Language }) {
  return (
    <div className="homePage">
      <Hero locale={locale} />
      <FeatureGrid />
      <ReaderShowcase />
      <Suspense fallback={<TutorialPreviewFallback locale={locale} />}>
        <TutorialPreview locale={locale} />
      </Suspense>
      <FinalCta locale={locale} />
    </div>
  );
}
