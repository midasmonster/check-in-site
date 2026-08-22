import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/site';

/**
 * Only public, indexable pages. The admin console, the API and the submission
 * confirmation page are all deliberately absent.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const routes: {
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  }[] = [
    { path: '/', priority: 1, changeFrequency: 'daily' },
    { path: '/about', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/latest', priority: 0.9, changeFrequency: 'daily' },
    { path: '/apply', priority: 0.9, changeFrequency: 'monthly' },
    { path: '/application-status', priority: 0.4, changeFrequency: 'yearly' },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
  ];

  return routes.map((route) => ({
    url: `${siteConfig.url}${route.path === '/' ? '' : route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
