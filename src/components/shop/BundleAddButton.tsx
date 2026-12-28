'use client';

import { Minus, Plus } from 'lucide-react';
import { bundleKey, useCart } from './CartProvider';
import type { ShopBundle } from '@/lib/shop/types';

// The same + that becomes a quantity control, for a whole bundle.
export default function BundleAddButton({ bundle }: { bundle: ShopBundle }) {
  const cart = useCart();
  const qty = cart.bundleQuantity(bundle.id);
  const add = () =>
    cart.add({
      kind: 'bundle',
      bundleId: bundle.id,
      productId: 0,
      optionIds: [],
      name: bundle.name,
      image: bundle.image,
      unit: 'Bundle',
      optionsLabel: null,
      unitPrice: bundle.finalPrice,
    });

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={add}
        aria-label={`Add ${bundle.name} to cart`}
        className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,.08),0_4px_12px_rgba(0,0,0,.08)] ring-1 ring-black/5 transition active:scale-90 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Plus size={20} strokeWidth={2.4} />
      </button>
    );
  }
  return (
    <div className="flex h-10 items-center rounded-full bg-ink text-white shadow-[0_4px_14px_rgba(0,0,0,.18)] animate-[stepper_.18s_ease-out]" role="group" aria-label={`${bundle.name} quantity`}>
      <button type="button" onClick={() => cart.setQuantity(bundleKey(bundle.id), qty - 1)} aria-label={qty === 1 ? `Remove ${bundle.name}` : `One less ${bundle.name}`} className="grid h-10 w-10 place-items-center rounded-full transition active:scale-90">
        <Minus size={18} strokeWidth={2.4} />
      </button>
      <span className="min-w-6 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">
        {qty}
      </span>
      <button type="button" onClick={add} disabled={qty >= 99} aria-label={`One more ${bundle.name}`} className="grid h-10 w-10 place-items-center rounded-full transition active:scale-90 disabled:opacity-40">
        <Plus size={18} strokeWidth={2.4} />
      </button>
    </div>
  );
}
