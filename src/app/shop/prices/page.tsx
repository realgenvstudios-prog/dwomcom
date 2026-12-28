import type { Metadata } from 'next';
import Link from 'next/link';
import PageTop from '@/components/shop/PageTop';
import { getCategories, getProducts } from '@/lib/shop/catalog';
import { money } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Market food prices in Accra today | DWOM',
  description: 'Today’s prices for tomatoes, onions, pepper, yam, plantain, rice, chicken, fish and more on DWOM, delivered in Accra.',
  alternates: { canonical: `${SITE_URL}/shop/prices` },
};

// A real, useful page people search for: what market food costs today.
export default async function PricesPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Accra' });
  const groups = categories
    .map((c) => ({ c, items: products.filter((p) => p.categoryId === c.id).sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((g) => g.items.length);
  return (
    <main className="mx-auto max-w-[900px] px-4 pb-10 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Today’s prices' }]} />
      <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink md:text-[40px]">Market food prices in Accra today</h1>
      <p className="mt-2 text-[16px] text-subtle">DWOM prices for {today}, for delivery in Accra. They change with the market, and this page updates with them.</p>
      <nav aria-label="Categories" className="mt-5 flex flex-wrap gap-2">
        {groups.map(({ c }) => (
          <a key={c.id} href={`#${c.slug}`} className="rounded-full bg-[#f3f2ef] px-3.5 py-1.5 text-[14px] text-ink hover:bg-[#ebe9e4]">
            {c.name}
          </a>
        ))}
      </nav>
      {groups.map(({ c, items }) => (
        <section key={c.id} id={c.slug} className="mt-9 scroll-mt-28">
          <h2 className="text-[20px] font-semibold text-ink">
            <Link href={`/shop/c/${c.slug}`} className="hover:underline">
              {c.name}
            </Link>
          </h2>
          <table className="mt-3 w-full text-left text-[15px]">
            <thead className="sr-only">
              <tr>
                <th>Item</th>
                <th>Size</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline/70">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3">
                    <Link href={`/shop/p/${p.slug}`} className="text-ink hover:underline">
                      {p.name}
                    </Link>
                    {p.localName ? <span className="block text-[13px] text-subtle">{p.localName}</span> : null}
                  </td>
                  <td className="py-2.5 pr-3 text-[14px] text-subtle">{p.defaultLabel ?? p.unit}</td>
                  <td className="whitespace-nowrap py-2.5 text-right tabular-nums">
                    {p.stock === 'out_of_stock' ? (
                      <span className="text-[14px] text-subtle">Sold out</span>
                    ) : (
                      <span className={p.discount > 0 ? 'font-medium text-brand-deep' : 'text-ink'}>{money(p.finalPrice)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </main>
  );
}
