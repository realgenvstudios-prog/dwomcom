import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import PageTop from '@/components/shop/PageTop';
import { toCard } from '@/lib/shop/card';
import CategoryChips from '@/components/shop/CategoryChips';
import ProductGrid from '@/components/shop/ProductGrid';
import { getCategories, getProducts, stockRank } from '@/lib/shop/catalog';
import { idFromSlug } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

// Built ahead of time and refreshed every few minutes. New items get their
// page on the first visit. If the backend is asleep during a build, pages
// are simply made on first visit instead.
export async function generateStaticParams() {
  try {
    return (await getCategories()).map((c) => ({ slug: c.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string) {
  const id = idFromSlug(slug);
  if (!id) return null;
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const category = categories.find((c) => c.id === id);
  if (!category) return null;
  const items = products.filter((p) => p.categoryId === id).sort((a, b) => stockRank(a) - stockRank(b));
  return { category, categories, items };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return {};
  const { category, items } = data;
  const title = `${category.name} delivered in Accra | DWOM`;
  const description =
    category.description ??
    `Shop ${items.length} ${category.name.toLowerCase()} on DWOM: ${items
      .slice(0, 4)
      .map((p) => p.name)
      .join(', ')} and more, delivered to your door.`;
  return { title, description, alternates: { canonical: `${SITE_URL}/shop/c/${category.slug}` }, openGraph: { title, description } };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { category, categories, items } = data;
  if (slug !== category.slug) permanentRedirect(`/shop/c/${category.slug}`);

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: category.name }]} />
      <CategoryChips categories={categories} current={category.id} />
      <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink md:mt-7 md:text-[40px]">{category.name}</h1>
      <div className="mt-3">
        {items.length ? <ProductGrid products={items.map(toCard)} /> : <p className="py-16 text-center text-subtle">Nothing here right now. Check back soon.</p>}
      </div>
    </main>
  );
}
