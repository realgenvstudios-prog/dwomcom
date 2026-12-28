'use client';

import { Minus, Plus } from 'lucide-react';
import { useCart, lineKey } from './CartProvider';
import type { CardProduct } from '@/lib/shop/types';

// One button that becomes the quantity control once something is in the cart,
// so a regular can stock up from the list without opening the product.
export default function AddButton({ product, size = 'md' }: { product: CardProduct; size?: 'md' | 'lg' }) {
  const cart = useCart();
  const optionIds = product.defaultOptionIds;
  const key = lineKey(product.id, optionIds);
  const qty = cart.quantityOf(product.id, optionIds);
  const out = product.stock === 'out_of_stock';
  const h = size === 'lg' ? 'h-12' : 'h-10';
  const w = size === 'lg' ? 'w-12' : 'w-10';

  if (out) return null;

  const label = product.defaultLabel;

  const add = () =>
    cart.add({
      productId: product.id,
      optionIds,
      name: product.name,
      image: product.image,
      unit: product.unit,
      optionsLabel: label || null,
      unitPrice: product.finalPrice,
    });

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={add}
        aria-label={`Add ${product.name} to cart`}
        className={`${h} ${w} grid place-items-center rounded-full bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,.08),0_4px_12px_rgba(0,0,0,.08)] ring-1 ring-black/5 transition active:scale-90 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
      >
        <Plus size={size === 'lg' ? 22 : 20} strokeWidth={2.4} />
      </button>
    );
  }

  return (
    <div
      className={`${h} flex items-center rounded-full bg-ink text-white shadow-[0_4px_14px_rgba(0,0,0,.18)] animate-[stepper_.18s_ease-out]`}
      role="group"
      aria-label={`${product.name} quantity`}
    >
      <button
        type="button"
        onClick={() => cart.setQuantity(key, qty - 1)}
        aria-label={qty === 1 ? `Remove ${product.name}` : `One less ${product.name}`}
        className={`${h} ${w} grid place-items-center rounded-full transition active:scale-90 focus-visible:outline-2 focus-visible:outline-white`}
      >
        <Minus size={18} strokeWidth={2.4} />
      </button>
      <span className="min-w-6 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        onClick={add}
        disabled={qty >= 99}
        aria-label={`One more ${product.name}`}
        className={`${h} ${w} grid place-items-center rounded-full transition active:scale-90 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white`}
      >
        <Plus size={18} strokeWidth={2.4} />
      </button>
    </div>
  );
}
