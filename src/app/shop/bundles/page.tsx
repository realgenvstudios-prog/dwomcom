import type { Metadata } from 'next';
import BundleCard from '@/components/shop/BundleCard';
import PageTop from '@/components/shop/PageTop';
import { getBundles } from '@/lib/shop/catalog';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Meal bundles: everything for one dish | DWOM',
  description: 'Jollof, waakye, fufu, banku and more: every ingredient for the dish in one bundle, delivered in Accra.',
  alternates: { canonical: `${SITE_URL}/shop/bundles` },
};

export default async function BundlesPage() {
  const bundles = await getBundles();
  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Bundles' }]} />
      <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink md:text-[40px]">Bundles</h1>
      <p className="mt-1 text-[15px] text-subtle">Everything for one dish, in one tap.</p>
      <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {bundles.map((b, i) => (
          <li key={b.id}>
            <BundleCard bundle={b} priority={i < 2} level={2} />
          </li>
        ))}
      </ul>
    </main>
  );
}
