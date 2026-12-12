import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/env';

const HEAVY_CRAWLERS = [
  'AhrefsBot',
  'SemrushBot',
  'MJ12bot',
  'DotBot',
  'DataForSeoBot',
  'BLEXBot',
  'PetalBot',
  'Bytespider',
  'serpstatbot',
  'SeekportBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/dashboard', '/admin', '/auth', '/signin', '/embed/', '/fa-app/', '/chat-shell.html'],
      },
      // SEO-tool and bulk crawlers: they fetch every page often, bring no visitors and use up
      // the function CPU budget. Search engines and AI assistants stay allowed.
      { userAgent: HEAVY_CRAWLERS, disallow: '/' },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`],
    host: SITE_URL,
  };
}
