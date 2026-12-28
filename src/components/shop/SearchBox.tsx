'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { prepare, search } from '@/lib/shop/search';
import { money } from '@/lib/shop/format';
import { trackSearch } from '@/lib/shop/track';

interface Item {
  id: number;
  slug: string;
  name: string;
  localName: string | null;
  category: string;
  description: string | null;
  image: string | null;
  price: number;
  unit: string;
  out: boolean;
}

let indexPromise: Promise<Item[]> | null = null;
function loadIndex(): Promise<Item[]> {
  indexPromise ??= fetch('/shop/search-index')
    .then((r) => (r.ok ? r.json() : { items: [] }))
    .then((d) => (Array.isArray(d.items) ? d.items : []))
    .catch(() => {
      indexPromise = null; // try again next time
      return [];
    });
  return indexPromise;
}

const SHOWN = 6;

// Results appear as you type; Enter opens the full results page.
export default function SearchBox({ initialQuery = '' }: { initialQuery?: string }) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [items, setItems] = useState<Item[] | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const index = useMemo(() => (items ? prepare(items) : null), [items]);
  const results = useMemo(() => (index && query.trim() ? search(index, query, SHOWN) : []), [index, query]);

  // A search counts once they stop typing for a moment (with how many things it found).
  useEffect(() => {
    if (!index || query.trim().length < 2) return;
    const t = setTimeout(() => trackSearch(query, search(index, query, 200).length, 'instant'), 1500);
    return () => clearTimeout(t);
  }, [index, query]);

  const warm = useCallback(() => {
    if (!items) loadIndex().then(setItems);
  }, [items]);

  // Close when tapping anywhere else.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    input.current?.blur();
    router.push(href);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (active >= 0 && results[active]) return go(`/shop/p/${results[active].slug}`);
    if (q) go(`/shop/search?q=${encodeURIComponent(q)}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      input.current?.blur();
    }
  };

  const showPanel = open && query.trim().length > 0;

  return (
    <form ref={wrap} role="search" action="/shop/search" onSubmit={submit} className="relative">
      <label className="flex h-11 items-center gap-2.5 rounded-full bg-[#f3f2ef] px-4 ring-ink/80 transition focus-within:bg-white focus-within:ring-2">
        <Search size={18} className="shrink-0 text-subtle" />
        <input
          ref={input}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label="Search products"
          placeholder="Search kontomire, rice, chicken..."
          value={query}
          onFocus={() => {
            warm();
            setOpen(true);
          }}
          onPointerEnter={warm}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKey}
          className="w-full bg-transparent text-[16px] text-ink placeholder:text-subtle focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              input.current?.focus();
            }}
            className="-mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-subtle hover:bg-black/5"
          >
            <X size={17} />
          </button>
        ) : null}
      </label>

      {showPanel ? (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl bg-white shadow-[0_12px_40px_rgba(0,0,0,.16)] ring-1 ring-black/5">
          {items === null ? (
            <p className="px-4 py-4 text-[15px] text-subtle">Searching...</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-4 text-[15px] text-subtle">
              Nothing found for <span className="font-medium text-ink">&ldquo;{query.trim()}&rdquo;</span>. Try another word, or its local name.
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-label="Products">
              {results.map((r, i) => (
                <li key={r.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onClick={() => go(`/shop/p/${r.slug}`)}
                    onPointerMove={() => setActive(i)}
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? 'bg-[#f5f4f1]' : ''}`}
                  >
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f5f4f1]">
                      {r.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.image} alt="" width={48} height={48} className={`h-full w-full object-cover ${r.out ? 'opacity-50 grayscale' : ''}`} />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-ink">{r.name}</span>
                      <span className="block truncate text-[13px] text-subtle">
                        {r.out ? 'Out of stock' : r.unit}
                        {r.localName ? ` · ${r.localName}` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold tabular-nums text-ink">{money(r.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="submit"
            className="flex w-full items-center gap-2 border-t border-hairline/70 px-4 py-3.5 text-left text-[15px] font-medium text-ink hover:bg-[#f5f4f1]"
          >
            <Search size={16} /> See all results for &ldquo;{query.trim()}&rdquo;
          </button>
        </div>
      ) : null}
    </form>
  );
}
