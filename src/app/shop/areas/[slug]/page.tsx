import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import CategoryRail from '@/components/shop/CategoryRail';
import JsonLd from '@/components/shop/JsonLd';
import PageTop from '@/components/shop/PageTop';
import ProductRow from '@/components/shop/ProductRow';
import { getCategories, getPopularIds, getProducts, getSettings, getZones, stockRank } from '@/lib/shop/catalog';
import { BUSINESS } from '@/lib/shop/business';
import { idFromSlug, money } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';
import type { ShopProduct } from '@/lib/shop/types';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  try {
    return (await getZones()).map((z) => ({ slug: z.slug }));
  } catch {
    return [];
  }
}

async function load(slug: string) {
  const id = idFromSlug(slug);
  if (!id) return null;
  const zone = (await getZones()).find((z) => z.id === id);
  return zone ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const z = await load((await params).slug);
  if (!z) return {};
  const title = `Grocery delivery in ${z.name}, Accra | DWOM`;
  const description = `Fresh Ghanaian market food and groceries delivered in ${z.name}. Vegetables, meat, fish, grains and more. Delivery to ${z.name} is ${money(z.deliveryFee)}. Pay by MoMo, card or cash.`;
  return { title, description, alternates: { canonical: `${SITE_URL}/shop/areas/${z.slug}` }, openGraph: { title, description } };
}

export default async function AreaPage({ params }: Props) {
  const { slug } = await params;
  const z = await load(slug);
  if (!z) notFound();
  if (slug !== z.slug) permanentRedirect(`/shop/areas/${z.slug}`);
  const [products, categories, popularIds, settings] = await Promise.all([getProducts(), getCategories(), getPopularIds(), getSettings().catch(() => null)]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const popular = popularIds.map((id) => byId.get(id)).filter((p): p is ShopProduct => !!p && p.stock !== 'out_of_stock');
  const fresh = products.filter((p) => p.categoryId === categories[0]?.id && p.stock !== 'out_of_stock').sort((a, b) => stockRank(a) - stockRank(b)).slice(0, 12);

  const faqs = [
    { q: `Does DWOM deliver to ${z.name}?`, a: `Yes. DWOM delivers groceries to ${z.name}, Accra. Add your address at checkout and we confirm we can reach it before you pay.` },
    { q: `How much is delivery to ${z.name}?`, a: `Delivery to ${z.name} is ${money(z.deliveryFee)}, plus a small service fee${settings?.serviceFee ? ` of ${money(settings.serviceFee)}` : ''}.${settings?.minimumOrder ? ` Orders under ${money(settings.minimumOrder)} in total pay a small-order fee that tops them up.` : ''}` },
    { q: 'How can I pay?', a: `${BUSINESS.payments.join(', ')}. Card and MoMo payments go through Paystack.` },
    { q: 'How do I order?', a: 'On this website, or in the DWOM app for Android and iPhone. The same account and cart work in both.' },
  ];

  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-10 pt-4 md:px-8 md:pt-6">
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: `Grocery delivery in ${z.name}`,
            serviceType: 'Grocery delivery',
            provider: { '@type': 'Organization', name: BUSINESS.name, url: BUSINESS.url },
            areaServed: { '@type': 'Place', name: `${z.name}, Accra, Ghana` },
            offers: { '@type': 'Offer', price: z.deliveryFee.toFixed(2), priceCurrency: 'GHS', description: 'Delivery fee' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ]}
      />
      <PageTop back={{ href: '/shop/areas', label: 'Areas' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Areas', href: '/shop/areas' }, { name: z.name }]} />
      <section className="mt-2 rounded-[28px] bg-[linear-gradient(135deg,#fde7e2_0%,#fcf1ef_55%,#fff6ee_100%)] px-5 py-7 md:px-10 md:py-10">
        <h1 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.035em] text-ink md:text-[48px]">Grocery delivery in {z.name}</h1>
        <p className="mt-3 max-w-[52ch] text-[16px] leading-snug text-[#5b5b60] md:text-[18px]">
          Fresh market food and everyday groceries, brought to your door in {z.name}. Delivery is {money(z.deliveryFee)}. Pay by MoMo, card or cash.
        </p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
          Start shopping
        </Link>
      </section>

      <div className="mt-8">
        <CategoryRail categories={categories} />
      </div>
      <ProductRow title={`Popular in Accra right now`} products={popular} priority />
      {fresh.length ? <ProductRow title={categories[0].name} href={`/shop/c/${categories[0].slug}`} products={fresh} /> : null}

      <section className="mt-12 max-w-[760px]">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Questions about delivery to {z.name}</h2>
        <dl className="mt-4 divide-y divide-hairline/70">
          {faqs.map((f) => (
            <div key={f.q} className="py-4">
              <dt className="text-[16px] font-medium text-ink">{f.q}</dt>
              <dd className="mt-1 text-[15px] leading-relaxed text-[#48484c]">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
