import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import type { ShopProduct } from '@/lib/shop/types';

// A shelf: swipe sideways on a phone, see more at once on a big screen.
export default function ProductRow({
  title,
  href,
  products,
  priority = false,
  tone = 'plain',
  note,
}: {
  title: string;
  href?: string;
  products: ShopProduct[];
  priority?: boolean;
  tone?: 'plain' | 'deal' | 'season';
  note?: string;
}) {
  if (products.length === 0) return null;
  const band =
    tone === 'deal'
      ? 'bg-[#fcf1ef] -mx-4 px-4 py-6 md:mx-0 md:rounded-[28px] md:px-8 md:py-8'
      : tone === 'season'
        ? 'bg-[#eef6ec] -mx-4 px-4 py-6 md:mx-0 md:rounded-[28px] md:px-8 md:py-8'
        : '';
  const heading = tone === 'deal' ? 'text-brand-deep' : tone === 'season' ? 'text-[#2f6b3a]' : 'text-ink';
  return (
    <section className={`mt-9 md:mt-12 ${band}`}>
      <div className="mb-3.5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className={`text-[21px] font-semibold tracking-[-0.02em] md:text-[24px] ${heading}`}>{title}</h2>
          {note ? <p className="mt-0.5 text-[14px] text-subtle">{note}</p> : null}
        </div>
        {href ? (
          <Link href={href} className="flex min-h-11 shrink-0 items-center gap-0.5 text-[15px] font-medium text-ink hover:underline">
            See all <ChevronRight size={17} />
          </Link>
        ) : null}
      </div>
      <div className={`-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${tone === 'plain' ? 'md:-mx-8 md:px-8' : 'md:-mx-8 md:px-8'}`}>
        <ul className="flex snap-x snap-mandatory gap-3 md:gap-5">
          {products.map((p, i) => (
            <li key={p.id} className="w-[calc((100vw-2rem-1.5rem)/2.4)] max-w-[200px] shrink-0 snap-start md:w-[188px]">
              <ProductCard product={p} priority={priority && i < 3} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
