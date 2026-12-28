import type { MetadataRoute } from 'next';
import { SHOP_PUBLIC } from '@/lib/shop/business';
import { SITE_URL } from '@/lib/shop/site';

// Search engines and AI crawlers may read the site. Private shop pages
// (cart, checkout, account) never; the whole shop only once it launches.
export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['/shop/api/', '/shop/cart', '/shop/checkout', '/shop/signin', '/shop/orders', '/shop/search'];
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: SHOP_PUBLIC ? privatePaths : ['/shop'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
