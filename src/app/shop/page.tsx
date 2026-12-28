import CategoryRail from '@/components/shop/CategoryRail';
import ShopHero from '@/components/shop/ShopHero';
import ProductRow from '@/components/shop/ProductRow';
import { getBundles, getCategories, getPopularIds, getProducts, stockRank as rank } from '@/lib/shop/catalog';
import BundleRow from '@/components/shop/BundleRow';
import type { ShopProduct } from '@/lib/shop/types';

export const revalidate = 300;

export default async function ShopHome() {
  const [products, categories, popularIds, bundles] = await Promise.all([getProducts(), getCategories(), getPopularIds(), getBundles().catch(() => [])]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const popular = popularIds.map((id) => byId.get(id)).filter((p): p is ShopProduct => !!p && p.stock !== 'out_of_stock');
  const deals = products.filter((p) => p.discount > 0 && p.stock !== 'out_of_stock');
  const seasonal = products.filter((p) => p.seasonal && p.stock !== 'out_of_stock');
  const shelves = categories
    .map((c) => ({
      category: c,
      items: products
        .filter((p) => p.categoryId === c.id)
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, 14),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-3 md:px-8 md:pt-6">
      <ShopHero />
      <div className="mt-6 md:mt-9" />
      <CategoryRail categories={categories.filter((c) => shelves.some((s) => s.category.id === c.id))} />
      <ProductRow title="Popular right now" products={popular} priority />
      <BundleRow bundles={bundles} />
      <ProductRow title="Deals" note="Lower prices on these" products={deals} tone="deal" />
      <ProductRow title="In season" note="At their best right now" products={seasonal} tone="season" />
      {shelves.map((s) => (
        <ProductRow key={s.category.id} title={s.category.name} href={`/shop/c/${s.category.slug}`} products={s.items} />
      ))}
    </main>
  );
}
