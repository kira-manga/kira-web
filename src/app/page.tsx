import type { Metadata } from 'next';
import { Suspense } from 'react';

import { FeatureGrid } from '@/components/home/feature-grid';
import { FinalCta } from '@/components/home/final-cta';
import { Hero } from '@/components/home/hero';
import { ReaderShowcase } from '@/components/home/reader-showcase';
import { TutorialPreview, TutorialPreviewFallback } from '@/components/home/tutorial-preview';
import { siteConfig } from '@/content/site';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: siteConfig.name,
    title: siteConfig.metadata.title,
    description: siteConfig.metadata.openGraphDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.metadata.title,
    description: siteConfig.metadata.shortDescription,
  },
};

export default function HomePage() {
  return (
    <div className="homePage">
      <Hero />
      <FeatureGrid />
      <ReaderShowcase />
      <Suspense fallback={<TutorialPreviewFallback />}>
        <TutorialPreview />
      </Suspense>
      <FinalCta />
    </div>
  );
}
