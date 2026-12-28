import Link from 'next/link';
import { getCategories, getZones } from '@/lib/shop/catalog';
import { BUSINESS } from '@/lib/shop/business';

// Where we deliver, what we sell, and help: for shoppers, and so search
// engines can reach every area and category page.
export default async function ShopFooter() {
  const [zones, categories] = await Promise.all([getZones().catch(() => []), getCategories().catch(() => [])]);
  const col = 'space-y-2 text-[14px]';
  const head = 'mb-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-subtle';
  const a = 'text-ink/80 hover:text-ink hover:underline';
  return (
    <footer className="mt-10 border-t border-hairline/70 bg-[#faf9f7] pb-36 pt-10 md:pb-16">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-8 px-4 md:grid-cols-4 md:px-8">
        <div>
          <p className={head}>We deliver to</p>
          <ul className={col}>
            {zones.map((z) => (
              <li key={z.id}>
                <Link href={`/shop/areas/${z.slug}`} className={a}>
                  {z.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/shop/areas" className={a}>
                All areas
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className={head}>Shop</p>
          <ul className={col}>
            {categories.slice(0, 8).map((c) => (
              <li key={c.id}>
                <Link href={`/shop/c/${c.slug}`} className={a}>
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/shop/bundles" className={a}>
                Bundles
              </Link>
            </li>
            <li>
              <Link href="/shop/prices" className={a}>
                Today&rsquo;s prices
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className={head}>Help</p>
          <ul className={col}>
            <li>
              <Link href="/shop/orders" className={a}>
                Your orders
              </Link>
            </li>
            <li>
              <a href={`tel:${BUSINESS.phone.tel}`} className={a}>
                {BUSINESS.phone.display}
              </a>
            </li>
            <li>
              <a href={`mailto:${BUSINESS.email}`} className={a}>
                {BUSINESS.email}
              </a>
            </li>
            <li>
              <Link href="/terms" className={a}>
                Terms
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={a}>
                Privacy
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className={head}>Get the app</p>
          <ul className={col}>
            <li>
              <a href={BUSINESS.apps.android} className={a} rel="noopener">
                Android
              </a>
            </li>
            <li>
              <a href={BUSINESS.apps.ios} className={a} rel="noopener">
                iPhone
              </a>
            </li>
            {BUSINESS.sameAs.slice(0, 2).map((s) => (
              <li key={s}>
                <a href={s} className={a} rel="noopener">
                  {s.includes('instagram') ? 'Instagram' : 'TikTok'}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-[1280px] px-4 text-[13px] text-subtle md:px-8">
        © {new Date().getFullYear()} {BUSINESS.legalName}. Fresh market food, delivered in {BUSINESS.city}.
      </p>
    </footer>
  );
}
