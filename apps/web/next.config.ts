import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
// Set when the site is served under a path of another site, such as /temp/amara.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;
// On Netlify the API is a function of the same site, so pages call it there.
const netlifySiteUrl = process.env.NETLIFY === 'true' ? process.env.URL : undefined;

const nextConfig: NextConfig = {
  basePath,
  ...(netlifySiteUrl ? { env: { AMARA_SITE_API_URL: `${netlifySiteUrl}${basePath ?? ''}` } } : {}),
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    // Visitors to the root of the site's own address are sent to the site.
    return basePath ? [{ source: '/', destination: basePath, basePath: false, permanent: false }] : [];
  },
  // The browser talks to the API through the site's own origin, so the
  // session cookie is first-party and no CORS setup is needed. On Netlify the
  // API is a function on the same site, so no rewrite is needed there.
  async rewrites() {
    if (process.env.NETLIFY === 'true') return [];
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/vendor/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
    ];
  },
};

export default nextConfig;
