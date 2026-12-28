import Link from 'next/link';
import AddButton from './AddButton';
import { money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { toCard } from '@/lib/shop/card';
import type { CardProduct, ShopProduct } from '@/lib/shop/types';

// Price first, then the name: shoppers scan price as they decide.
export default function ProductCard({ product: given, priority = false, level = 3 }: { product: CardProduct | ShopProduct; priority?: boolean; level?: 2 | 3 }) {
  // Full products are slimmed here, before anything reaches the browser.
  const product: CardProduct = 'optionGroups' in given ? toCard(given) : given;
  const out = product.stock === 'out_of_stock';
  const img = sized(product.image, 360);
  const Title = level === 2 ? 'h2' : 'h3';
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#f5f4f1]">
        {img ? (
          // Cloudinary sizes the photo; next/image optimisation is off on this site.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={img}
            alt={product.name}
            width={360}
            height={360}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            className={`h-full w-full object-cover transition duration-300 group-hover:scale-[1.03] ${out ? 'opacity-45 grayscale' : ''}`}
          />
        ) : null}
        {product.discount > 0 && !out ? (
          <span className="absolute left-2 top-2 rounded-full bg-brand-deep px-2 py-0.5 text-[12px] font-semibold text-white">
            {Math.round(product.discount)}% off
          </span>
        ) : null}
        {out ? (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[12px] font-medium text-ink">Out of stock</span>
        ) : null}
        <div className="absolute bottom-2 right-2 z-10">
          <AddButton product={product} />
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
        <span className={`text-[16px] font-semibold tabular-nums ${product.discount > 0 ? 'text-brand-deep' : 'text-ink'}`}>
          {money(product.finalPrice)}
        </span>
        {product.discount > 0 ? <span className="text-[13px] text-subtle line-through tabular-nums">{money(product.price)}</span> : null}
      </div>
      <Title className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-ink">
        {/* The whole card opens the product; the + button sits above this link. */}
        <Link href={`/shop/p/${product.slug}`} className="after:absolute after:inset-0 after:z-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink">
          {product.name}
        </Link>
      </Title>
      <p className="mt-0.5 truncate text-[13px] text-subtle">
        {product.defaultLabel ?? product.unit}
        {product.localName ? <span> · {product.localName}</span> : null}
      </p>
    </article>
  );
}
