import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import PageTop from '@/components/shop/PageTop';
import ProductBuy from '@/components/shop/ProductBuy';
import ProductRow from '@/components/shop/ProductRow';
import TrackOnMount from '@/components/shop/TrackOnMount';
import { getCategories, getProducts, stockRank } from '@/lib/shop/catalog';
import { idFromSlug, money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

// Built ahead of time and refreshed every few minutes. New items get their
// page on the first visit. If the backend is asleep during a build, pages
// are simply made on first visit instead.
export async function generateStaticParams() {
  try {
    return (await getProducts()).map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string) {
  const id = idFromSlug(slug);
  if (!id) return null;
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const product = products.find((p) => p.id === id);
  if (!product) return null;
  const category = categories.find((c) => c.id === product.categoryId) ?? null;
  const related = products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id && p.stock !== 'out_of_stock')
    .sort((a, b) => stockRank(a) - stockRank(b))
    .slice(0, 12);
  return { product, category, related };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return {};
  const { product: p } = data;
  const title = `${p.name}${p.localName ? ` (${p.localName})` : ''} | DWOM`;
  const description =
    p.description ?? `Buy ${p.name.toLowerCase()} on DWOM for ${money(p.finalPrice)} (${p.defaultLabel ?? p.unit}). Fresh from the market, delivered to your door in Accra.`;
  const image = sized(p.image, 1200);
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/shop/p/${p.slug}` },
    openGraph: { title, description, images: image ? [{ url: image }] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();
  const { product: p, category, related } = data;
  if (slug !== p.slug) permanentRedirect(`/shop/p/${p.slug}`);

  const url = `${SITE_URL}/shop/p/${p.slug}`;
  // What Google reads to show the price and stock in search results.
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      ...(p.localName ? { alternateName: p.localName } : {}),
      ...(p.description ? { description: p.description } : {}),
      ...(p.image ? { image: [sized(p.image, 1200)] } : {}),
      ...(category ? { category: category.name } : {}),
      sku: String(p.id),
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'GHS',
        price: p.finalPrice.toFixed(2),
        availability: p.stock === 'out_of_stock' ? 'https://schema.org/OutOfStock' : p.stock === 'low_stock' ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: 'DWOM' },
        areaServed: { '@type': 'City', name: 'Accra' },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Shop', item: `${SITE_URL}/shop` },
        ...(category ? [{ '@type': 'ListItem', position: 2, name: category.name, item: `${SITE_URL}/shop/c/${category.slug}` }] : []),
        { '@type': 'ListItem', position: category ? 3 : 2, name: p.name, item: url },
      ],
    },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-44 pt-4 md:px-8 md:pb-40 md:pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <TrackOnMount name="product_viewed" props={{ productId: p.id, productName: p.name, categoryId: p.categoryId, price: p.finalPrice }} />
      <PageTop
        back={category ? { href: `/shop/c/${category.slug}`, label: category.name } : { href: '/shop', label: 'Shop' }}
        crumbs={[{ name: 'Shop', href: '/shop' }, ...(category ? [{ name: category.name, href: `/shop/c/${category.slug}` }] : []), { name: p.name }]}
      />

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:gap-12">
        <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] bg-[#f5f4f1] md:aspect-square">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sized(p.image, 900) ?? undefined}
              srcSet={`${sized(p.image, 600)} 600w, ${sized(p.image, 900)} 900w, ${sized(p.image, 1200)} 1200w`}
              sizes="(min-width: 768px) 50vw, 100vw"
              alt={p.name}
              width={900}
              height={900}
              fetchPriority="high"
              className={`h-full w-full object-cover ${p.stock === 'out_of_stock' ? 'opacity-50 grayscale' : ''}`}
            />
          ) : null}
          {p.discount > 0 ? (
            <span className="absolute left-4 top-4 rounded-full bg-brand-deep px-3 py-1 text-[14px] font-semibold text-white">{Math.round(p.discount)}% off</span>
          ) : null}
        </div>

        <div className="md:pt-4">
          <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] md:text-[40px]">{p.name}</h1>
          {p.localName ? <p className="mt-1.5 text-[16px] text-subtle">Also called {p.localName}</p> : null}
          <div className="mt-5">
            <ProductBuy product={p} basePrice={p.basePrice} />
          </div>
          {p.description ? (
            <div className="mt-8 border-t border-hairline pt-6">
              <h2 className="text-[15px] font-semibold text-ink">About this item</h2>
              <p className="mt-2 text-[16px] leading-relaxed text-[#48484c]">{p.description}</p>
            </div>
          ) : null}
        </div>
      </div>

      {category ? <ProductRow title={`More ${category.name.toLowerCase()}`} href={`/shop/c/${category.slug}`} products={related} /> : null}
    </main>
  );
}
