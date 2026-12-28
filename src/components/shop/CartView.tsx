'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Loader2, Minus, PencilLine, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart, type CartLine } from './CartProvider';
import { useAccount } from './AccountProvider';
import { useAddresses } from './AddressProvider';
import { useShopSettings } from './ShopSettings';
import { estimate } from '@/lib/shop/fees';
import { money, round2 } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { discounted, unitPrice } from '@/lib/shop/pricing';
import type { ShopOptionGroup, StockStatus } from '@/lib/shop/types';

interface Fresh {
  products: { id: number; slug: string; basePrice: number; discount: number; stock: StockStatus; optionGroups: ShopOptionGroup[]; image: string | null }[];
  bundles: { id: number; slug: string; finalPrice: number }[];
}

type LineState = { slug?: string; soldOut?: boolean; changed?: boolean; low?: boolean };

function Note({ line, onSave }: { line: CartLine; onSave: (note: string) => void }) {
  const [open, setOpen] = useState(!!line.notes);
  const [value, setValue] = useState(line.notes ?? '');
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1.5 flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-subtle hover:text-ink">
        <PencilLine size={14} /> Add a note for the shopper
      </button>
    );
  }
  return (
    <label className="mt-2 block">
      <span className="sr-only">Note for {line.name}</span>
      <input
        value={value}
        maxLength={200}
        placeholder="e.g. ripe ones, not too big"
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => value !== (line.notes ?? '') && onSave(value.trim())}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        className="h-10 w-full rounded-xl border border-hairline bg-white px-3 text-[16px] focus:border-ink focus:outline-none"
      />
    </label>
  );
}

export default function CartView() {
  const cart = useCart();
  const { user, ready: accountReady } = useAccount();
  const { current, checks } = useAddresses();
  const settings = useShopSettings();
  const [fresh, setFresh] = useState<Fresh | null>(null);

  const ids = useMemo(
    () =>
      [
        ...new Set(
          cart.lines.flatMap((l) => (l.kind === 'custom' ? (l.ingredients ?? []).map((i) => i.productId) : l.kind === 'bundle' ? [] : [l.productId])),
        ),
      ]
        .sort((a, b) => a - b)
        .join(','),
    [cart.lines],
  );
  const bundleIds = useMemo(
    () => [...new Set(cart.lines.filter((l) => l.kind === 'bundle' || l.kind === 'custom').map((l) => l.bundleId))].sort().join(','),
    [cart.lines],
  );
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  // Today's prices and stock for what's in the cart.
  useEffect(() => {
    if (!ids && !bundleIds) return;
    let gone = false;
    fetch(`/shop/api/cart-products?p=${ids}&b=${bundleIds}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !gone && d && setFresh(d))
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [ids, bundleIds]);

  const lineState = useMemo(() => {
    const out: Record<string, LineState> = {};
    const prices: Record<string, number> = {};
    for (const l of cart.lines) {
      if (l.kind === 'custom') {
        // A changed bundle: today's prices for what's in it, with the bundle's discount.
        const b = fresh?.bundles.find((x) => x.id === l.bundleId);
        const parts = (l.ingredients ?? []).map((i) => ({ i, p: fresh?.products.find((x) => x.id === i.productId) }));
        const missing = !!fresh && (!b || parts.some((x) => !x.p));
        out[l.key] = { slug: b?.slug, changed: missing, soldOut: parts.some((x) => x.p?.stock === 'out_of_stock') };
        if (fresh && !missing) prices[l.key] = round2(parts.reduce((t, x) => t + x.p!.basePrice * x.i.quantity, 0) * (1 - (l.discount ?? 0) / 100));
        continue;
      }
      if (l.kind === 'bundle') {
        const b = fresh?.bundles.find((x) => x.id === l.bundleId);
        out[l.key] = { slug: b?.slug, changed: !!fresh && !b };
        if (b) prices[l.key] = b.finalPrice;
        continue;
      }
      const p = fresh?.products.find((x) => x.id === l.productId);
      if (!p) {
        out[l.key] = { changed: !!fresh };
        continue;
      }
      const known = new Set(p.optionGroups.flatMap((g) => g.options.map((o) => o.id)));
      const changed = l.optionIds.some((id) => !known.has(id));
      out[l.key] = { slug: p.slug, soldOut: p.stock === 'out_of_stock', low: p.stock === 'low_stock', changed };
      if (!changed) prices[l.key] = discounted(unitPrice(p.basePrice, p.optionGroups, l.optionIds), p.discount);
    }
    return { out, prices };
  }, [cart.lines, fresh]);

  const { reprice } = cart;
  useEffect(() => {
    if (fresh) reprice(lineState.prices);
  }, [fresh, lineState.prices, reprice]);

  if (!cart.ready || !accountReady) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-subtle">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (cart.count === 0) {
    return (
      <div className="mx-auto max-w-[420px] py-16 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fcf1ef] text-brand-deep">
          <ShoppingBag size={28} />
        </span>
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.03em] text-ink">Your cart is empty</h1>
        <p className="mt-2 text-[16px] text-subtle">Add a few things and they&rsquo;ll show up here{user ? ', and in the DWOM app too' : ''}.</p>
        <Link href="/shop" className="mt-7 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
          Start shopping
        </Link>
      </div>
    );
  }

  const check = current ? checks[current.id] : undefined;
  const delivery = check?.deliverable && typeof check.deliveryFee === 'number' ? check.deliveryFee : null;
  const e = estimate(cart.subtotal, settings, delivery);
  const blocked = cart.lines.some((l) => lineState.out[l.key]?.soldOut || lineState.out[l.key]?.changed);

  const deliveryRow = !user ? (
    <span className="text-subtle">After you sign in</span>
  ) : !current ? (
    <span className="text-subtle">Add an address</span>
  ) : check && !check.deliverable ? (
    <span className="text-brand-deep">Not available here yet</span>
  ) : delivery !== null ? (
    <span className="tabular-nums">{money(delivery)}</span>
  ) : (
    <span className="text-subtle">Checking...</span>
  );

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_360px] md:items-start md:gap-12">
      <div>
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink md:text-[36px]">Your cart</h1>
          {!confirmEmpty ? (
            <button type="button" onClick={() => setConfirmEmpty(true)} className="mt-1 flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2 text-[14px] text-subtle hover:text-brand-deep">
              <Trash2 size={16} /> Empty cart
            </button>
          ) : null}
        </div>
        <p className="mt-1 text-[15px] text-subtle">
          {cart.count} {cart.count === 1 ? 'item' : 'items'}
          {user ? ' · the same cart as in the DWOM app' : ''}
        </p>

        {confirmEmpty ? (
          <div role="alertdialog" aria-label="Empty your cart?" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fcf1ef] p-4">
            <span className="text-[15px] font-medium text-ink">Remove everything from your cart?</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmEmpty(false)} className="h-10 rounded-full bg-white px-4 text-[14px] font-medium text-ink">
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEmpty(false);
                  cart.clear();
                }}
                className="h-10 rounded-full bg-brand-deep px-4 text-[14px] font-semibold text-white"
              >
                Empty cart
              </button>
            </div>
          </div>
        ) : null}

        {cart.error ? (
          <div role="alert" className="mt-4 flex items-start gap-3 rounded-2xl bg-[#fcf1ef] p-4 text-[15px] text-ink">
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-brand-deep" />
            <span className="flex-1">{cart.error}</span>
            <button type="button" onClick={cart.dismissError} aria-label="Dismiss" className="-m-1 grid h-8 w-8 place-items-center rounded-full hover:bg-black/5">
              <X size={16} />
            </button>
          </div>
        ) : null}

        <ul className="mt-5 divide-y divide-hairline/70 border-y border-hairline/70">
          {cart.lines.map((l) => {
            const s = lineState.out[l.key] ?? {};
            const href = s.slug ? (l.kind === 'bundle' || l.kind === 'custom' ? `/shop/b/${s.slug}` : `/shop/p/${s.slug}`) : null;
            const img = sized(l.image, 160);
            return (
              <li key={l.key} className="flex gap-3.5 py-4">
                <div className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#f5f4f1] ${s.soldOut ? 'opacity-50 grayscale' : ''}`}>
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" width={80} height={80} className="h-full w-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {href ? (
                        <Link href={href} className="line-clamp-2 text-[16px] leading-snug text-ink hover:underline">
                          {l.name}
                        </Link>
                      ) : (
                        <p className="line-clamp-2 text-[16px] leading-snug text-ink">{l.name}</p>
                      )}
                      <p className="mt-0.5 text-[13px] text-subtle">
                        {l.optionsLabel || l.unit}
                        {l.quantity > 1 ? ` · ${money(l.unitPrice)} each` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-[16px] font-semibold tabular-nums text-ink">{money(round2(l.unitPrice * l.quantity))}</span>
                  </div>

                  {l.kind === 'custom' && l.ingredients?.length ? (
                    <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-subtle">{l.ingredients.map((i) => `${i.quantity} ${i.name}`).join(', ')}</p>
                  ) : null}
                  {s.soldOut ? (
                    <p className="mt-1.5 text-[13px] font-medium text-brand-deep">{l.kind === 'custom' ? 'Something in this bundle is out of stock. Remove it to check out.' : 'Out of stock for now. Remove it to check out.'}</p>
                  ) : s.changed ? (
                    <p className="mt-1.5 text-[13px] font-medium text-brand-deep">This item has changed. Remove it and add it again.</p>
                  ) : s.low ? (
                    <p className="mt-1.5 text-[13px] font-medium text-[#b86b00]">Only a few left</p>
                  ) : null}

                  <div className="mt-2 flex items-center justify-between gap-3">
                    <div className="flex h-10 items-center rounded-full bg-[#f3f2ef]" role="group" aria-label={`${l.name} quantity`}>
                      <button
                        type="button"
                        onClick={() => cart.setQuantity(l.key, l.quantity - 1)}
                        aria-label={l.quantity === 1 ? `Remove ${l.name}` : `One less ${l.name}`}
                        className="grid h-10 w-10 place-items-center rounded-full text-ink"
                      >
                        {l.quantity === 1 ? <Trash2 size={16} /> : <Minus size={16} strokeWidth={2.4} />}
                      </button>
                      <span className="w-7 text-center text-[15px] font-semibold tabular-nums" aria-live="polite">
                        {l.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => cart.setQuantity(l.key, l.quantity + 1)}
                        disabled={l.quantity >= 99 || s.soldOut || s.changed}
                        aria-label={`One more ${l.name}`}
                        className="grid h-10 w-10 place-items-center rounded-full text-ink disabled:opacity-35"
                      >
                        <Plus size={16} strokeWidth={2.4} />
                      </button>
                    </div>
                    <button type="button" onClick={() => cart.setQuantity(l.key, 0)} className="h-10 px-1 text-[14px] text-subtle underline-offset-2 hover:text-ink hover:underline">
                      Remove
                    </button>
                  </div>
                  <Note line={l} onSave={(note) => cart.setNote(l.key, note)} />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/shop" className="inline-flex h-11 items-center text-[15px] font-medium text-ink underline underline-offset-2">
            Keep shopping
          </Link>
        </div>
      </div>

      <aside className="rounded-[24px] bg-[#f7f6f3] p-5 md:sticky md:top-28">
        <h2 className="text-[18px] font-semibold text-ink">Order estimate</h2>
        <dl className="mt-4 space-y-2.5 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">Items</dt>
            <dd className="tabular-nums">{money(e.items)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">Delivery{current && user ? ` to ${current.label || 'your address'}` : ''}</dt>
            <dd>{deliveryRow}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">Service fee</dt>
            <dd className="tabular-nums">{money(e.service)}</dd>
          </div>
          {e.smallOrder > 0 ? (
            <div className="flex justify-between gap-4">
              <dt className="text-subtle">Small-order fee</dt>
              <dd className="tabular-nums">{money(e.smallOrder)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4 border-t border-hairline pt-3 text-[17px] font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(e.total)}</dd>
          </div>
        </dl>
        {e.toAvoidFee > 0 ? (
          <p className="mt-3 text-[13px] leading-relaxed text-subtle">
            Orders under {money(settings.minimumOrder)} in total pay a small-order fee that tops them up. Add {money(e.toAvoidFee)} more to skip it.
          </p>
        ) : null}
        <p className="mt-3 text-[13px] text-subtle">Discount codes and payment come next, at checkout.</p>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline/70 bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
          {blocked ? <p className="mx-auto mb-2 max-w-md text-center text-[13px] text-brand-deep md:text-left">Remove the items marked in red to continue.</p> : null}
          {user ? (
            <Link
              href="/shop/checkout"
              aria-disabled={blocked}
              onClick={(ev) => blocked && ev.preventDefault()}
              className={`mx-auto flex h-14 max-w-md items-center justify-center gap-2 rounded-full text-[17px] font-semibold ${blocked ? 'pointer-events-none bg-[#d9d7d2] text-[#8a8a8e]' : 'bg-ink text-white'}`}
            >
              Go to checkout <span className="tabular-nums">· {money(e.total)}</span>
            </Link>
          ) : (
            <Link href="/shop/signin?next=%2Fshop%2Fcart" className="mx-auto flex h-14 max-w-md items-center justify-center rounded-full bg-ink text-[17px] font-semibold text-white">
              Sign in to check out
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
