import type { MetadataRoute } from 'next';
import { ALL_TOOLS } from '@/data/tools';
import { TOOL_CATEGORIES } from '@/data/categories';
import { GUIDES } from '@/data/guides';
import { absoluteUrl } from '@/lib/seo/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date('2026-12-01T00:00:00.000Z');

  const staticRoutes = [
    '',
    '/tools',
    '/categories',
    '/guides',
    '/recent',
    '/about',
    '/contact',
    '/privacy-policy',
    '/terms',
    '/disclaimer',
  ].map((path) => ({
    url: absoluteUrl(path || '/'),
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: path === '' ? 1 : 0.7,
  }));

  const categoryRoutes = TOOL_CATEGORIES.map((cat) => ({
    url: absoluteUrl(`/categories/${cat.id}`),
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  const toolRoutes = ALL_TOOLS.map((tool) => ({
    url: absoluteUrl(`/tools/${tool.slug}`),
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: tool.popular ? 0.9 : 0.8,
  }));

  const guideRoutes = GUIDES.map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: new Date(guide.updatedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.75,
  }));

  return [...staticRoutes, ...categoryRoutes, ...toolRoutes, ...guideRoutes];
}
