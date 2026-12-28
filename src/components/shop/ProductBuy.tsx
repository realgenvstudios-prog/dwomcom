'use client';

import { useMemo, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { useCart } from './CartProvider';
import { defaultSelection, discounted, unitPrice } from '@/lib/shop/pricing';
import { money } from '@/lib/shop/format';
import type { ShopProduct } from '@/lib/shop/types';

// Options, quantity and the add button. The price updates as options change,
// using the same rules the backend charges by.
export default function ProductBuy({ product, basePrice }: { product: ShopProduct; basePrice: number }) {
  const cart = useCart();
  const [selected, setSelected] = useState<number[]>(() => defaultSelection(product.optionGroups));
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const out = product.stock === 'out_of_stock';

  const price = useMemo(() => unitPrice(basePrice, product.optionGroups, selected), [basePrice, product.optionGroups, selected]);
  const final = discounted(price, product.discount);
  const label = product.optionGroups
    .flatMap((g) => g.options.filter((o) => selected.includes(o.id)).map((o) => o.label))
    .join(', ');
  const inCart = cart.quantityOf(product.id, selected);

  const pick = (groupId: number, optionId: number, required: boolean) => {
    const group = product.optionGroups.find((g) => g.id === groupId)!;
    const others = selected.filter((id) => !group.options.some((o) => o.id === id));
    const isOn = selected.includes(optionId);
    // A required choice always has one option; an optional one can be turned off.
    setSelected(isOn && !required ? others : [...others, optionId]);
  };

  const add = () => {
    cart.add(
      {
        productId: product.id,
        optionIds: selected,
        name: product.name,
        image: product.image,
        unit: product.unit,
        optionsLabel: label || null,
        unitPrice: final,
      },
      qty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className={`text-[28px] font-semibold tabular-nums tracking-[-0.02em] ${product.discount > 0 ? 'text-brand-deep' : 'text-ink'}`}>{money(final)}</span>
        {product.discount > 0 ? <span className="text-[16px] text-subtle line-through tabular-nums">{money(price)}</span> : null}
      </div>
      <p className="mt-0.5 text-[14px] text-subtle">{label || product.unit}</p>
      {product.stock === 'low_stock' ? <p className="mt-2 text-[14px] font-medium text-[#b86b00]">Only a few left</p> : null}
      {out ? <p className="mt-2 text-[14px] font-medium text-brand-deep">Out of stock for now</p> : null}

      {product.optionGroups.map((g) => (
        <fieldset key={g.id} className="mt-6">
          <legend className="mb-2.5 text-[15px] font-semibold text-ink">
            {g.name}
            {!g.required ? <span className="ml-1.5 text-[13px] font-normal text-subtle">Optional</span> : null}
          </legend>
          <div className="flex flex-wrap gap-2">
            {g.options.map((o) => {
              const on = selected.includes(o.id);
              const extra =
                o.priceMultiplier != null && o.priceMultiplier !== 1
                  ? money(discounted(unitPrice(basePrice, product.optionGroups, [o.id]), product.discount))
                  : o.extraCharge > 0
                    ? `+ ${money(o.extraCharge)}`
                    : null;
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={on}
                  disabled={out}
                  onClick={() => pick(g.id, o.id, g.required)}
                  className={`flex min-h-11 items-center gap-2 rounded-2xl border px-4 py-2 text-left text-[15px] transition disabled:opacity-50 ${
                    on ? 'border-ink bg-ink text-white' : 'border-hairline bg-white text-ink hover:border-ink/40'
                  }`}
                >
                  {on ? <Check size={16} strokeWidth={2.6} /> : null}
                  <span>{o.label}</span>
                  {extra ? <span className={`text-[13px] tabular-nums ${on ? 'text-white/75' : 'text-subtle'}`}>{extra}</span> : null}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* On phones this bar stays at the bottom of the screen, where thumbs are. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline/70 bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:mt-8 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-md items-center gap-3 md:mx-0">
          <div className="flex h-12 shrink-0 items-center rounded-full bg-[#f3f2ef]" role="group" aria-label="Quantity">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1 || out}
              aria-label="One less"
              className="grid h-12 w-12 place-items-center rounded-full text-ink disabled:opacity-35"
            >
              <Minus size={18} strokeWidth={2.4} />
            </button>
            <span className="w-6 text-center text-[16px] font-semibold tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              disabled={qty >= 99 || out}
              aria-label="One more"
              className="grid h-12 w-12 place-items-center rounded-full text-ink disabled:opacity-35"
            >
              <Plus size={18} strokeWidth={2.4} />
            </button>
          </div>
          <button
            type="button"
            onClick={add}
            disabled={out}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[16px] font-semibold text-white transition active:scale-[.98] disabled:bg-[#d9d7d2] disabled:text-[#8a8a8e]"
          >
            {out ? (
              'Out of stock'
            ) : added ? (
              <>
                <Check size={18} strokeWidth={2.6} /> Added
              </>
            ) : (
              <>
                Add <span className="tabular-nums">{money(final * qty)}</span>
              </>
            )}
          </button>
        </div>
        {inCart > 0 && !added ? (
          <p className="mx-auto mt-2 max-w-md text-center text-[13px] text-subtle md:text-left">{inCart} of this already in your cart</p>
        ) : null}
      </div>
    </div>
  );
}
