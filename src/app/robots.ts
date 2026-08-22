import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Nothing here is secret — these paths are also protected by
        // authentication and by X-Robots-Tag headers. This just keeps them out
        // of the index.
        disallow: ['/admin', '/admin/', '/api/', '/apply/submitted'],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
