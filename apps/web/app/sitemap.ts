import type { MetadataRoute } from 'next';
import { API_URL } from '@/lib/api';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = ['', '/search', '/thithi', '/pooja', '/archive', '/privacy'].map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: 'weekly',
    priority: path === '' ? 1 : 0.6,
  }));
  try {
    const res = await fetch(`${API_URL}/api/memorials/slugs`, { next: { revalidate: 3600 } });
    if (!res.ok) return pages;
    const { memorials } = (await res.json()) as { memorials: { slug: string; updatedAt: string }[] };
    return [...pages, ...memorials.map((m) => ({ url: `${SITE}/m/${m.slug}`, lastModified: m.updatedAt, changeFrequency: 'monthly' as const, priority: 0.8 }))];
  } catch {
    return pages;
  }
}
