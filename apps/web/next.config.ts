import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Workspace packages ship TypeScript source, so Next compiles them.
  transpilePackages: ['@vigas/core', '@vigas/db', '@vigas/tokens', '@vigas/api-client'],
  outputFileTracingIncludes: {
    '/*': ['../../content/articles/**/*', './src/assets/fonts/**/*'],
  },
  cacheLife: {
    /**
     * Public content (news, leaderboard, prices). Admin edits and new stories refresh it at once
     * through cache tags, so the timed refresh only has to catch slow drift. Every refresh renders
     * pages again and costs function CPU, so it runs hourly, not every few minutes.
     */
    content: { stale: 300, revalidate: 3_600, expire: 604_800 },
    /** Slower-moving catalogue data (tools directory). */
    catalog: { stale: 300, revalidate: 21_600, expire: 604_800 },
    /** "Live" blocks such as recent sessions. */
    live: { stale: 60, revalidate: 900, expire: 3_600 },
  },
  async headers() {
    return [
      {
        source: '/_expo/static/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/assets/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/chat-shell.html',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/v1/:path*',
        destination: '/api/v1/:path*',
      },
    ];
  },
};

export default nextConfig;
