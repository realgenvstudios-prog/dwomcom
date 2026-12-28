import type { Metadata } from 'next';
import Link from 'next/link';
import ProductGrid from '@/components/shop/ProductGrid';
import CategoryRail from '@/components/shop/CategoryRail';
import PageTop from '@/components/shop/PageTop';
import { toCard } from '@/lib/shop/card';
import TrackOnMount from '@/components/shop/TrackOnMount';
import { getCategories, getProducts } from '@/lib/shop/catalog';
import { prepare, search } from '@/lib/shop/search';

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = first((await searchParams).q);
  // Search results are not pages Google should list.
  return { title: q ? `"${q}" | DWOM` : 'Search | DWOM', robots: { index: false, follow: true } };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? '').trim().slice(0, 80);

export default async function SearchPage({ searchParams }: Props) {
  const q = first((await searchParams).q);
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const index = prepare(products.map((p) => ({ ...p, category: catName.get(p.categoryId) ?? p.categoryName })));
  const results = q ? search(index, q, 60) : [];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Search' }]} />
      {q ? <TrackOnMount search={{ query: q, resultCount: results.length }} /> : null}
      {q ? (
        <>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-ink md:text-[32px]">
            {results.length ? (
              <>
                {results.length} {results.length === 1 ? 'result' : 'results'} for &ldquo;{q}&rdquo;
              </>
            ) : (
              <>Nothing found for &ldquo;{q}&rdquo;</>
            )}
          </h1>
          {results.length ? (
            <div className="mt-5">
              <ProductGrid products={results.map(toCard)} />
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-[16px] text-subtle">Check the spelling, try a shorter word, or search by its local name. Or browse a category:</p>
              <div className="mt-6">
                <CategoryRail categories={categories} />
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-ink md:text-[32px]">What are you looking for?</h1>
          <p className="mt-2 text-[16px] text-subtle">
            Use the search box above, or <Link href="/shop" className="text-ink underline">go back to the shop</Link>.
          </p>
        </>
      )}
    </main>
  );
}
