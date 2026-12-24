import type { MetadataRoute } from 'next';

import { siteConfig } from '@/content/site';
import { buildSitemapEntries } from '@/lib/sitemap-entries';
import { getTutorials } from '@/lib/tutorial-api';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const result = await getTutorials();
  const tutorialSlugs = result.status === 'ok' ? result.data.map(({ slug }) => slug) : [];
  return buildSitemapEntries(siteConfig.url, tutorialSlugs);
}
