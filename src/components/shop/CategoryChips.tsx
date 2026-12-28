'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { ShopCategory } from '@/lib/shop/types';

// Jump between categories without going back to the shop's front page.
export default function CategoryChips({ categories, current }: { categories: ShopCategory[]; current?: number }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const box = nav.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'instant' as ScrollBehavior });
  }, [current]);
  return (
    <nav
      ref={nav} aria-label="Categories" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-8 md:px-8 [&::-webkit-scrollbar]:hidden">
      <ul className="flex gap-2">
        {categories.map((c) => (
          <li key={c.id} className="shrink-0">
            <Link
              href={`/shop/c/${c.slug}`}
              aria-current={c.id === current ? 'page' : undefined}
              className={`flex h-9 items-center rounded-full px-4 text-[14px] transition ${
                c.id === current ? 'bg-ink text-white' : 'bg-[#f3f2ef] text-ink hover:bg-[#ebe9e4]'
              }`}
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
