import { NextResponse } from 'next/server';
import { getBundles, getProducts } from '@/lib/shop/catalog';

// Today's price, options and stock for what's in a cart, so the cart page
// never shows an old price or misses that something sold out.
export const revalidate = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ids = (url.searchParams.get('p') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100);
  const bundleIds = (url.searchParams.get('b') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
  const [products, bundles] = await Promise.all([ids.length ? getProducts() : [], bundleIds.length ? getBundles().catch(() => []) : []]);
  const want = new Set(ids);
  const wantB = new Set(bundleIds);
  return NextResponse.json(
    {
      products: products
        .filter((p) => want.has(p.id))
        .map((p) => ({ id: p.id, slug: p.slug, basePrice: p.basePrice, discount: p.discount, stock: p.stock, optionGroups: p.optionGroups, image: p.image })),
      bundles: bundles.filter((b) => wantB.has(b.id)).map((b) => ({ id: b.id, slug: b.slug, finalPrice: b.finalPrice })),
      foundAllProducts: ids.every((id) => products.some((p) => p.id === id)),
    },
    { headers: { 'Cache-Control': 'public, max-age=60' } },
  );
}
