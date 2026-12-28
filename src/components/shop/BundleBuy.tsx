'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import { customKey, useCart } from './CartProvider';
import { money, round2 } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import type { ShopBundle } from '@/lib/shop/types';

// The bundle, with what's inside it. Each item can go up or down, or be
// taken out. Unchanged, it's the bundle at its own price. Changed, it's
// priced as the items chosen, with the bundle's discount: the same rule as
// the app, and what the backend charges at checkout.
export default function BundleBuy({ bundle }: { bundle: ShopBundle }) {
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [amounts, setAmounts] = useState<number[]>(() => bundle.items.map((i) => i.quantity));

  const changed = amounts.some((a, i) => a !== bundle.items[i].quantity);
  const included = amounts.filter((a) => a > 0).length;
  const base = changed ? round2(bundle.items.reduce((t, it, i) => t + it.unitPrice * amounts[i], 0)) : bundle.price;
  const price = round2(base * (1 - bundle.discount / 100));
  const ingredients = useMemo(
    () => bundle.items.map((it, i) => ({ productId: it.productId, name: it.name, quantity: amounts[i], unitPrice: it.unitPrice })).filter((i) => i.quantity > 0),
    [bundle.items, amounts],
  );
  const inCart = changed ? cart.lines.find((l) => l.key === customKey(bundle.id, ingredients))?.quantity ?? 0 : cart.bundleQuantity(bundle.id);

  const step = (i: number, d: number) => setAmounts((a) => a.map((v, j) => (j === i ? Math.max(0, Math.min(99, v + d)) : v)));

  const add = () => {
    if (included === 0) return;
    if (changed) {
      cart.add(
        {
          kind: 'custom',
          bundleId: bundle.id,
          productId: 0,
          optionIds: [],
          ingredients,
          discount: bundle.discount,
          name: `${bundle.name} (Customized)`,
          image: bundle.image,
          unit: 'Customized bundle',
          optionsLabel: `${included} of ${bundle.items.length} items`,
          unitPrice: price,
        },
        qty,
      );
    } else {
      cart.add({ kind: 'bundle', bundleId: bundle.id, productId: 0, optionIds: [], name: bundle.name, image: bundle.image, unit: 'Bundle', optionsLabel: null, unitPrice: bundle.finalPrice }, qty);
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <>
      <div className="mt-4 flex items-baseline gap-2">
        <span className={`text-[28px] font-semibold tabular-nums tracking-[-0.02em] ${bundle.discount > 0 ? 'text-brand-deep' : 'text-ink'}`}>{money(price)}</span>
        {bundle.discount > 0 ? <span className="text-[16px] text-subtle line-through tabular-nums">{money(base)}</span> : null}
      </div>
      {changed ? <p className="mt-0.5 text-[14px] font-medium text-ink">Customized: {included} of {bundle.items.length} items</p> : null}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline/70 bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-md items-center gap-3 md:mx-0">
          <div className="flex h-12 shrink-0 items-center rounded-full bg-[#f3f2ef]" role="group" aria-label="How many bundles">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="One less bundle" className="grid h-12 w-12 place-items-center rounded-full text-ink disabled:opacity-35">
              <Minus size={18} strokeWidth={2.4} />
            </button>
            <span className="w-6 text-center text-[16px] font-semibold tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} disabled={qty >= 99} aria-label="One more bundle" className="grid h-12 w-12 place-items-center rounded-full text-ink disabled:opacity-35">
              <Plus size={18} strokeWidth={2.4} />
            </button>
          </div>
          <button
            type="button"
            onClick={add}
            disabled={included === 0}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[16px] font-semibold text-white transition active:scale-[.98] disabled:bg-[#d9d7d2] disabled:text-[#8a8a8e]"
          >
            {included === 0 ? (
              'Add at least one item'
            ) : added ? (
              <>
                <Check size={18} strokeWidth={2.6} /> Added
              </>
            ) : (
              <>
                Add <span className="tabular-nums">{money(price * qty)}</span>
              </>
            )}
          </button>
        </div>
        {inCart > 0 && !added ? <p className="mx-auto mt-2 max-w-md text-center text-[13px] text-subtle md:text-left">{inCart} of this already in your cart</p> : null}
      </div>

      <div className="mt-8 border-t border-hairline pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-[15px] font-semibold text-ink">What&rsquo;s inside ({bundle.items.length})</h2>
          {changed ? (
            <button type="button" onClick={() => setAmounts(bundle.items.map((i) => i.quantity))} className="flex h-9 items-center gap-1.5 text-[14px] font-medium text-ink underline-offset-2 hover:underline">
              <RotateCcw size={14} /> Reset to the original bundle
            </button>
          ) : (
            <span className="text-[13px] text-subtle">Change amounts or take things out</span>
          )}
        </div>
        <ul className="mt-2 divide-y divide-hairline/70">
          {bundle.items.map((it, i) => {
            const pic = sized(it.image, 120);
            const a = amounts[i];
            return (
              <li key={`${it.productId}-${i}`} className="flex items-center gap-3 py-2.5">
                <Link href={`/shop/p/${it.slug}`} className={`flex min-w-0 flex-1 items-center gap-3 ${a === 0 ? 'opacity-55' : ''}`}>
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f5f4f1]">
                    {pic ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pic} alt="" width={48} height={48} loading="lazy" className={`h-full w-full object-cover ${a === 0 ? 'grayscale' : ''}`} />
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate text-[15px] text-ink ${a === 0 ? 'line-through' : ''}`}>{it.name}</span>
                    <span className="block text-[13px] text-subtle tabular-nums">{a === 0 ? 'Taken out' : `${money(it.unitPrice)} each`}</span>
                  </span>
                </Link>
                <div className="flex h-9 shrink-0 items-center rounded-full bg-[#f3f2ef]" role="group" aria-label={`${it.name} amount`}>
                  <button type="button" onClick={() => step(i, -1)} disabled={a === 0} aria-label={a === 1 ? `Take out ${it.name}` : `One less ${it.name}`} className="grid h-9 w-9 place-items-center rounded-full text-ink disabled:opacity-30">
                    <Minus size={15} strokeWidth={2.4} />
                  </button>
                  <span className="w-5 text-center text-[14px] font-semibold tabular-nums">{a}</span>
                  <button type="button" onClick={() => step(i, 1)} disabled={a >= 99} aria-label={`One more ${it.name}`} className="grid h-9 w-9 place-items-center rounded-full text-ink disabled:opacity-30">
                    <Plus size={15} strokeWidth={2.4} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
