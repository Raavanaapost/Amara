import type { MetadataRoute } from 'next';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function robots(): MetadataRoute.Robots {
  if (process.env.NEXT_PUBLIC_NOINDEX === 'true') return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/account', '/admin', '/checkout', '/signin', '/signup', '/reminders', '/pooja/book', '/pooja/bookings', '/api/', '/m/*/edit'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
