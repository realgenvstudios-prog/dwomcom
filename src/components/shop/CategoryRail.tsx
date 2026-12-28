import Link from 'next/link';
import { sized } from '@/lib/shop/image';
import type { ShopCategory } from '@/lib/shop/types';

// Pictures with names: faster to recognise than words alone.
export default function CategoryRail({ categories }: { categories: ShopCategory[] }) {
  return (
    <nav aria-label="Categories" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-8 md:px-8 [&::-webkit-scrollbar]:hidden">
      <ul className="flex snap-x gap-3 md:gap-4">
        {categories.map((c) => {
          const img = sized(c.image, 200);
          return (
            <li key={c.id} className="w-[76px] shrink-0 snap-start md:w-[92px]">
              <Link href={`/shop/c/${c.slug}`} className="group flex flex-col items-center gap-1.5 rounded-2xl text-center focus-visible:outline-2 focus-visible:outline-ink">
                <span className="block aspect-square w-full overflow-hidden rounded-2xl bg-[#f5f4f1]">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" width={200} height={200} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  ) : null}
                </span>
                <span className="line-clamp-2 text-[12.5px] leading-tight text-ink md:text-[13.5px]">{c.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
