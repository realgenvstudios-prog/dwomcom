import { NextResponse } from 'next/server';
import { getCategories, getProducts, stockRank } from '@/lib/shop/catalog';
import { sized } from '@/lib/shop/image';

// The catalog in its smallest useful form, for instant search as you type.
// Fetched once per visit, when the search box is first used.
export const revalidate = 300;

export async function GET() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const items = products
    .sort((a, b) => stockRank(a) - stockRank(b))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      localName: p.localName,
      category: catName.get(p.categoryId) ?? p.categoryName,
      description: p.description ? p.description.slice(0, 160) : null,
      image: sized(p.image, 96),
      price: p.finalPrice,
      unit: p.defaultLabel ?? p.unit,
      out: p.stock === 'out_of_stock',
    }));
  return NextResponse.json(
    { items, categories: categories.map((c) => ({ name: c.name, slug: c.slug })) },
    { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600' } },
  );
}
