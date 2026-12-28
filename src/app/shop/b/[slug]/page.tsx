import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import BundleBuy from '@/components/shop/BundleBuy';
import PageTop from '@/components/shop/PageTop';
import { getBundles } from '@/lib/shop/catalog';
import { idFromSlug, money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  try {
    return (await getBundles()).map((b) => ({ slug: b.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string) {
  const id = idFromSlug(slug);
  if (!id) return null;
  return (await getBundles()).find((b) => b.id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await load((await params).slug);
  if (!b) return {};
  const title = `${b.name} | DWOM`;
  const description = b.description ?? `${b.name}: ${b.items.map((i) => i.name).slice(0, 5).join(', ')} and more in one bundle, for ${money(b.finalPrice)}. Delivered in Accra.`;
  const image = sized(b.image, 1200);
  return { title, description, alternates: { canonical: `${SITE_URL}/shop/b/${b.slug}` }, openGraph: { title, description, images: image ? [{ url: image }] : undefined } };
}

export default async function BundlePage({ params }: Props) {
  const { slug } = await params;
  const b = await load(slug);
  if (!b) notFound();
  if (slug !== b.slug) permanentRedirect(`/shop/b/${b.slug}`);
  const saving = Math.round((b.itemsTotal - b.finalPrice) * 100) / 100;
  const url = `${SITE_URL}/shop/b/${b.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: b.name,
    ...(b.description ? { description: b.description } : {}),
    ...(b.image ? { image: [sized(b.image, 1200)] } : {}),
    sku: `bundle-${b.id}`,
    offers: { '@type': 'Offer', url, priceCurrency: 'GHS', price: b.finalPrice.toFixed(2), availability: 'https://schema.org/InStock', seller: { '@type': 'Organization', name: 'DWOM' }, areaServed: { '@type': 'City', name: 'Accra' } },
  };
  const img = sized(b.image, 1200);

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-44 pt-4 md:px-8 md:pb-40 md:pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <PageTop back={{ href: '/shop/bundles', label: 'Bundles' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Bundles', href: '/shop/bundles' }, { name: b.name }]} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] md:gap-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] bg-[#f5f4f1]">
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={img} alt={b.name} width={1200} height={900} fetchPriority="high" className="h-full w-full object-cover" />
          ) : null}
          {saving >= 1 ? <span className="absolute left-4 top-4 rounded-full bg-brand-deep px-3 py-1 text-[14px] font-semibold text-white">Save {money(saving)}</span> : null}
        </div>
        <div className="md:pt-4">
          <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] md:text-[40px]">{b.name}</h1>
          {b.description ? <p className="mt-3 text-[16px] leading-relaxed text-[#48484c]">{b.description}</p> : null}
          {saving >= 1 ? <p className="mt-2 text-[14px] text-subtle">{money(b.itemsTotal)} if bought one by one</p> : null}
          <BundleBuy bundle={b} />
        </div>
      </div>
    </main>
  );
}
