import Link from 'next/link';
import BundleAddButton from './BundleAddButton';
import { money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import type { ShopBundle } from '@/lib/shop/types';

// A wider card than a product: bundles are a meal, so the photo gets room.
export default function BundleCard({ bundle, priority = false, level = 3 }: { bundle: ShopBundle; priority?: boolean; level?: 2 | 3 }) {
  const Title = level === 2 ? 'h2' : 'h3';
  const img = sized(bundle.image, 640);
  const saving = Math.round((bundle.itemsTotal - bundle.finalPrice) * 100) / 100;
  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#f5f4f1]">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={bundle.name} width={640} height={480} loading={priority ? 'eager' : 'lazy'} decoding="async" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : null}
        {saving >= 1 ? (
          <span className="absolute left-2 top-2 rounded-full bg-brand-deep px-2 py-0.5 text-[12px] font-semibold text-white">Save {money(saving)}</span>
        ) : null}
        <div className="absolute bottom-2 right-2 z-10">
          <BundleAddButton bundle={bundle} />
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap">
        <span className={`text-[16px] font-semibold tabular-nums ${bundle.discount > 0 ? 'text-brand-deep' : 'text-ink'}`}>{money(bundle.finalPrice)}</span>
        {bundle.discount > 0 ? <span className="text-[13px] text-subtle line-through tabular-nums">{money(bundle.price)}</span> : null}
      </div>
      <Title className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-ink">
        <Link href={`/shop/b/${bundle.slug}`} className="after:absolute after:inset-0 after:z-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ink">
          {bundle.name}
        </Link>
      </Title>
      <p className="mt-0.5 truncate text-[13px] text-subtle">
        {bundle.items.length} items{bundle.description ? ` · ${bundle.description}` : ''}
      </p>
    </article>
  );
}
