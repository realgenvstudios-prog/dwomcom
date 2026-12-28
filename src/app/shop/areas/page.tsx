import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import PageTop from '@/components/shop/PageTop';
import { getSettings, getZones } from '@/lib/shop/catalog';
import { money } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Where DWOM delivers in Accra | DWOM',
  description: 'The Accra areas DWOM delivers groceries to, with the delivery fee for each.',
  alternates: { canonical: `${SITE_URL}/shop/areas` },
};

export default async function AreasPage() {
  const [zones, settings] = await Promise.all([getZones(), getSettings().catch(() => null)]);
  return (
    <main className="mx-auto max-w-[900px] px-4 pb-10 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Delivery areas' }]} />
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink md:text-[40px]">Where we deliver</h1>
      <p className="mt-2 text-[16px] text-subtle">
        DWOM delivers groceries to these areas of Accra. Add your address at checkout and we&rsquo;ll confirm we can reach you.
        {settings?.minimumOrder ? ` Orders under ${money(settings.minimumOrder)} in total pay a small-order fee.` : ''}
      </p>
      <ul className="mt-6 divide-y divide-hairline/70 rounded-[22px] border border-hairline/80 bg-white">
        {zones.map((z) => (
          <li key={z.id}>
            <Link href={`/shop/areas/${z.slug}`} className="flex items-center gap-3 px-4 py-4 hover:bg-black/[.02]">
              <MapPin size={19} className="shrink-0 text-brand-deep" />
              <span className="flex-1 text-[16px] font-medium text-ink">{z.name}</span>
              <span className="text-[14px] text-subtle tabular-nums">{money(z.deliveryFee)} delivery</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[14px] text-subtle">If your area isn&rsquo;t listed, we don&rsquo;t deliver there yet.</p>
    </main>
  );
}
