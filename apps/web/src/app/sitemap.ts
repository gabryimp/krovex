import type { MetadataRoute } from 'next';

const BASE_URL = process.env['NEXT_PUBLIC_SITE_URL'] ?? 'https://krovex-tau.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ['', '/pricing', '/download', '/docs', '/status', '/legal'];
  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/docs' ? 'weekly' : 'monthly',
    priority: route === '' ? 1 : route === '/docs' ? 0.9 : 0.7,
  }));
}
