import type { MetadataRoute } from 'next';
import { getBundles, getCategories, getProducts, getZones } from '@/lib/shop/catalog';
import { SHOP_PUBLIC } from '@/lib/shop/business';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 3600;

// Every public page, rebuilt hourly so new products appear on their own.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const site: MetadataRoute.Sitemap = ['', '/privacy', '/terms'].map((p) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: 'monthly', priority: p ? 0.3 : 1 }));
  if (!SHOP_PUBLIC) return site;
  const [products, categories, bundles, zones] = await Promise.all([
    getProducts().catch(() => []),
    getCategories().catch(() => []),
    getBundles().catch(() => []),
    getZones().catch(() => []),
  ]);
  const page = (path: string, priority: number, changeFrequency: 'daily' | 'weekly' = 'daily') => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency, priority });
  return [
    ...site,
    page('/shop', 0.9),
    page('/shop/prices', 0.8),
    page('/shop/bundles', 0.7),
    page('/shop/areas', 0.7, 'weekly'),
    ...zones.map((z) => page(`/shop/areas/${z.slug}`, 0.7, 'weekly')),
    ...categories.map((c) => page(`/shop/c/${c.slug}`, 0.7)),
    ...bundles.map((b) => page(`/shop/b/${b.slug}`, 0.6)),
    ...products.filter((p) => p.stock !== 'out_of_stock').map((p) => page(`/shop/p/${p.slug}`, 0.6)),
  ];
}
