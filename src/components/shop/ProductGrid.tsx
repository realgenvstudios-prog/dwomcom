'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from './ProductCard';
import type { CardProduct } from '@/lib/shop/types';

const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'name', label: 'Name: A to Z' },
] as const;
type SortId = (typeof SORTS)[number]['id'];

interface Choice {
  sort: SortId;
  dealsOnly: boolean;
  inStockOnly: boolean;
}
const NONE: Choice = { sort: 'recommended', dealsOnly: false, inStockOnly: false };

const rank = (p: CardProduct) => (p.stock === 'in_stock' ? 0 : p.stock === 'low_stock' ? 1 : 2);

function apply(products: CardProduct[], c: Choice): CardProduct[] {
  const list = products.filter((p) => (!c.dealsOnly || p.discount > 0) && (!c.inStockOnly || p.stock !== 'out_of_stock'));
  const by =
    c.sort === 'price-asc'
      ? (a: CardProduct, b: CardProduct) => a.finalPrice - b.finalPrice
      : c.sort === 'price-desc'
        ? (a: CardProduct, b: CardProduct) => b.finalPrice - a.finalPrice
        : c.sort === 'name'
          ? (a: CardProduct, b: CardProduct) => a.name.localeCompare(b.name)
          : () => 0;
  // Sold-out items always go last; "recommended" keeps the order the page gave.
  return [...list].sort((a, b) => rank(a) - rank(b) || by(a, b));
}

const activeCount = (c: Choice) => (c.sort !== 'recommended' ? 1 : 0) + (c.dealsOnly ? 1 : 0) + (c.inStockOnly ? 1 : 0);

export default function ProductGrid({ products, sortable = true }: { products: CardProduct[]; sortable?: boolean }) {
  const [choice, setChoice] = useState<Choice>(NONE);
  const [draft, setDraft] = useState<Choice>(NONE);
  const dialog = useRef<HTMLDialogElement>(null);
  const hasDeals = products.some((p) => p.discount > 0);
  const hasSoldOut = products.some((p) => p.stock === 'out_of_stock');

  const shown = useMemo(() => apply(products, choice), [products, choice]);
  const draftCount = useMemo(() => apply(products, draft).length, [products, draft]);
  const active = activeCount(choice);

  const open = () => {
    setDraft(choice);
    dialog.current?.showModal();
    // Start on the sheet itself, not its close button (which would show a focus ring after a tap).
    dialog.current?.focus();
  };
  const close = () => dialog.current?.close();
  const confirm = () => {
    setChoice(draft);
    close();
  };

  // Tapping the dimmed background closes the panel.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener('click', onClick);
    return () => d.removeEventListener('click', onClick);
  }, []);

  return (
    <div>
      {sortable ? (
        <div className="mb-5 flex items-center justify-between gap-3">
          <p className="text-[15px] text-subtle" aria-live="polite">
            {shown.length} {shown.length === 1 ? 'item' : 'items'}
            {choice.sort !== 'recommended' ? <span> · {SORTS.find((s) => s.id === choice.sort)?.label}</span> : null}
          </p>
          <button
            type="button"
            onClick={open}
            aria-haspopup="dialog"
            className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition active:scale-[.97] ${
              active ? 'bg-ink text-white' : 'bg-[#f3f2ef] text-ink hover:bg-[#ebe9e4]'
            }`}
          >
            <SlidersHorizontal size={17} strokeWidth={2.2} aria-hidden />
            Filter
            {active ? (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] font-semibold text-ink tabular-nums">{active}</span>
            ) : null}
          </button>
        </div>
      ) : null}

      {shown.length ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-5 xl:grid-cols-6">
          {shown.map((p, i) => (
            <li key={p.id}>
              <ProductCard product={p} priority={i < 4} level={2} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="py-16 text-center">
          <p className="text-[16px] text-subtle">Nothing matches these filters.</p>
          <button type="button" onClick={() => setChoice(NONE)} className="mt-3 text-[15px] font-medium text-ink underline">
            Clear filters
          </button>
        </div>
      )}

      {/* A bottom sheet on phones, a centred panel on bigger screens. */}
      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-labelledby="filter-title"
        className="outline-none m-0 mt-auto w-full max-w-none rounded-t-[28px] bg-white p-0 text-ink shadow-[0_-10px_40px_rgba(0,0,0,.18)] backdrop:bg-black/40 open:animate-[rise_.22s_ease-out] md:m-auto md:max-w-[440px] md:rounded-[28px]"
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 id="filter-title" className="text-[20px] font-semibold tracking-[-0.02em]">
            Sort and filter
          </h2>
          <button type="button" onClick={close} aria-label="Close" className="-mr-2 grid h-11 w-11 place-items-center rounded-full hover:bg-black/5">
            <X size={20} />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto px-5 pb-2">
          <fieldset>
            <legend className="mb-1 text-[13px] font-medium text-subtle">Sort by</legend>
            {SORTS.map((s) => {
              const on = draft.sort === s.id;
              return (
                <label key={s.id} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border-b border-hairline/70 text-[16px] last:border-0">
                  <span>{s.label}</span>
                  <input type="radio" name="sort" className="peer sr-only" checked={on} onChange={() => setDraft((d) => ({ ...d, sort: s.id }))} />
                  <span
                    aria-hidden
                    className={`grid h-6 w-6 place-items-center rounded-full border-2 transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${
                      on ? 'border-ink bg-ink text-white' : 'border-[#c9c7c1]'
                    }`}
                  >
                    {on ? <Check size={14} strokeWidth={3} /> : null}
                  </span>
                </label>
              );
            })}
          </fieldset>

          {hasDeals || hasSoldOut ? (
            <fieldset className="mt-5">
              <legend className="mb-1 text-[13px] font-medium text-subtle">Show</legend>
              {hasDeals ? <Toggle label="Deals only" on={draft.dealsOnly} onChange={(v) => setDraft((d) => ({ ...d, dealsOnly: v }))} /> : null}
              {hasSoldOut ? <Toggle label="Hide out of stock" on={draft.inStockOnly} onChange={(v) => setDraft((d) => ({ ...d, inStockOnly: v }))} /> : null}
            </fieldset>
          ) : null}
        </div>

        <div className="flex items-center gap-3 border-t border-hairline/70 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setDraft(NONE)}
            disabled={activeCount(draft) === 0}
            className="h-12 rounded-full px-4 text-[15px] font-medium text-ink underline-offset-2 hover:underline disabled:text-[#b4b2ad] disabled:no-underline"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={draftCount === 0}
            className="h-12 flex-1 rounded-full bg-ink text-[16px] font-semibold text-white transition active:scale-[.98] disabled:bg-[#d9d7d2] disabled:text-[#8a8a8e]"
          >
            {draftCount === 0 ? 'No items match' : `Show ${draftCount} ${draftCount === 1 ? 'item' : 'items'}`}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border-b border-hairline/70 text-[16px] last:border-0">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={`relative h-7 w-12 rounded-full transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${on ? 'bg-ink' : 'bg-[#dedcd6]'}`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[left] ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </label>
  );
}
