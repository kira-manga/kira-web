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

  const entries: MetadataRoute.Sitemap = [];
  for (const [index, route] of routes.entries()) {
    const enUrl = formatSitemapUrl(baseUrl, route);
    const arRoute = route ? `/ar${route}` : '/ar';
    const arUrl = formatSitemapUrl(baseUrl, arRoute);
    const changeFrequency = index === 0 ? 'weekly' : 'monthly';
    const priority = index === 0 ? 1 : route === '/activate' ? 0.9 : route.startsWith('/tutorials') ? 0.8 : 0.6;
    const alternates = {
      languages: {
        en: enUrl,
        ar: arUrl,
        'x-default': enUrl,
      },
    };

    entries.push({ url: enUrl, changeFrequency, priority, alternates });
    entries.push({ url: arUrl, changeFrequency, priority, alternates });
  }

  return entries;
}
