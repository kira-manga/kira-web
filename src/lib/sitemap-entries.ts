import type { MetadataRoute } from 'next';

const staticRoutes = [
  '',
  '/activate',
  '/tutorials',
  '/guide',
  '/support',
  '/privacy',
  '/terms',
  '/takedown',
  '/data-deletion',
] as const;

export function formatSitemapUrl(baseUrl: string, route: string): string {
  const normalizedBase = baseUrl.replace(/\/$/, '');
  if (!route || route === '/') return normalizedBase;
  return `${normalizedBase}${route.endsWith('/') ? route : `${route}/`}`;
}

export function buildSitemapEntries(baseUrl: string, tutorialSlugs: readonly string[]): MetadataRoute.Sitemap {
  const tutorialRoutes = tutorialSlugs.map((slug) => `/tutorials/${slug}`);
  const routes = [
    staticRoutes[0],
    staticRoutes[1],
    staticRoutes[2],
    ...tutorialRoutes,
    ...staticRoutes.slice(3),
  ];
  return routes.map((route, index) => ({
    url: formatSitemapUrl(baseUrl, route),
    changeFrequency: index === 0 ? 'weekly' : 'monthly',
    priority: index === 0 ? 1 : route === '/activate' ? 0.9 : route.startsWith('/tutorials') ? 0.8 : 0.6,
  }));
}
