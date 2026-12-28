import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import BundleCard from './BundleCard';
import type { ShopBundle } from '@/lib/shop/types';

export default function BundleRow({ bundles }: { bundles: ShopBundle[] }) {
  if (bundles.length === 0) return null;
  return (
    <section className="mt-9 md:mt-12">
      <div className="mb-3.5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[21px] font-semibold tracking-[-0.02em] text-ink md:text-[24px]">Bundles</h2>
          <p className="mt-0.5 text-[14px] text-subtle">Everything for one dish, in one tap</p>
        </div>
        <Link href="/shop/bundles" className="flex min-h-11 shrink-0 items-center gap-0.5 text-[15px] font-medium text-ink hover:underline">
          See all <ChevronRight size={17} />
        </Link>
      </div>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-8 md:px-8 [&::-webkit-scrollbar]:hidden">
        <ul className="flex snap-x snap-mandatory gap-3 md:gap-5">
          {bundles.map((b, i) => (
            <li key={b.id} className="w-[72vw] max-w-[300px] shrink-0 snap-start md:w-[280px]">
              <BundleCard bundle={b} priority={i < 2} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
