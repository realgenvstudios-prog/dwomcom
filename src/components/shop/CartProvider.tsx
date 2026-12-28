'use client';

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAccount } from './AccountProvider';
import { round2 } from '@/lib/shop/format';
import { shopFetch } from '@/lib/shop/client';
import { track } from '@/lib/shop/track';

// The cart.
// Signed out: kept in this browser.
// Signed in: the customer's account cart on the backend, the same one the
// app shows. Signing in moves anything added while signed out into it.
// Changes show at once and are saved in the background, in order; quick
// taps on + or - are sent as one update. If saving fails, the cart is
// reloaded from the backend so it never shows something that isn't saved.

export interface CartLine {
  key: string;
  /**
   * A product, a fixed bundle, or a bundle the shopper changed ('custom').
   * Lines saved before bundles existed have none: products.
   */
  kind?: 'product' | 'bundle' | 'custom';
  /** Bundles only. Bundle lines have productId 0. */
  bundleId?: number;
  /** Changed bundles only: what's in one of them. Priced with the bundle's discount. */
  ingredients?: { productId: number; name: string; quantity: number; unitPrice: number }[];
  /** Changed bundles only: the bundle's discount percentage. */
  discount?: number;
  productId: number;
  optionIds: number[];
  name: string;
  image: string | null;
  unit: string;
  optionsLabel: string | null;
  /** What one unit costs, after any discount. The backend prices the real order. */
  unitPrice: number;
  quantity: number;
  /** A note for whoever picks it, e.g. "ripe ones". */
  notes?: string | null;
  /** The backend's id for this line (signed in only). */
  remoteId?: string;
}

interface Snapshot {
  lines: CartLine[];
  mode: 'guest' | 'account';
  /** True while the account cart is first loaded or a guest cart moved into it. */
  syncing: boolean;
  error: string | null;
}

interface CartState extends Snapshot {
  ready: boolean;
  count: number;
  subtotal: number;
  quantityOf: (productId: number, optionIds?: number[]) => number;
  bundleQuantity: (bundleId: number) => number;
  add: (line: Omit<CartLine, 'key' | 'quantity'>, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  setNote: (key: string, note: string) => void;
  clear: () => void;
  dismissError: () => void;
  /** Signed out only: today's prices (signed in, the backend's prices are used). */
  reprice: (prices: Record<string, number>) => void;
}

const STORAGE_KEY = 'dwom_web_cart_v1';
// Changed bundles aren't in the account cart (the app keeps them on the
// phone too), so a signed-in shopper's are kept here, per account.
const CUSTOM_KEY = (id: number) => `dwom_web_custom_bundles_v1:${id}`;
const MAX_QTY = 99;
const DEBOUNCE_MS = 350;
const EMPTY: CartLine[] = [];
const SERVER_SNAPSHOT: Snapshot = { lines: EMPTY, mode: 'guest', syncing: false, error: null };

export const lineKey = (productId: number, optionIds: number[] = []) => [productId, ...[...optionIds].sort((a, b) => a - b)].join('-');
export const bundleKey = (bundleId: number) => `b-${bundleId}`;
/** Same bundle, same changes: same line. */
export const customKey = (bundleId: number, ingredients: { productId: number; quantity: number }[]) =>
  `cb-${bundleId}-${[...ingredients].sort((a, b) => a.productId - b.productId).map((i) => `${i.productId}x${i.quantity}`).join('.')}`;
const isCustom = (key: string) => key.startsWith('cb-');
const keyOf = (l: Pick<CartLine, 'kind' | 'bundleId' | 'productId' | 'optionIds' | 'ingredients'>) =>
  l.kind === 'custom' ? customKey(l.bundleId ?? 0, l.ingredients ?? []) : l.kind === 'bundle' ? bundleKey(l.bundleId ?? 0) : lineKey(l.productId, l.optionIds);

function readCustom(id: number): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_KEY(id)) || '[]');
    return Array.isArray(raw) ? raw.filter((l) => l && l.kind === 'custom' && Number.isInteger(l.quantity) && l.quantity > 0 && Array.isArray(l.ingredients)) : [];
  } catch {
    return [];
  }
}

/* ---------- the store ---------- */

let state: Snapshot | null = null;
let accountId: number | null = null;
const listeners = new Set<() => void>();
/** What the backend holds for each line, so only real changes are sent. */
const saved = new Map<string, { remoteId: string; quantity: number; notes: string | null }>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let queue: Promise<unknown> = Promise.resolve();

function readLocal(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return EMPTY;
    return raw.filter(
      (l) =>
        l &&
        typeof l.key === 'string' &&
        Number.isInteger(l.quantity) &&
        l.quantity > 0 &&
        (l.kind === 'bundle' || l.kind === 'custom' ? Number.isInteger(l.bundleId) && l.bundleId > 0 : Number.isInteger(l.productId) && l.productId > 0),
    );
  } catch {
    return EMPTY;
  }
}

function snapshot(): Snapshot {
  if (state === null) state = { lines: readLocal(), mode: 'guest', syncing: false, error: null };
  return state;
}

function set(patch: Partial<Snapshot>) {
  state = { ...snapshot(), ...patch };
  if (patch.lines) {
    try {
      if (state.mode === 'guest') localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines));
      else if (accountId) localStorage.setItem(CUSTOM_KEY(accountId), JSON.stringify(state.lines.filter((l) => l.kind === 'custom')));
    } catch {
      // Private mode or full storage: the cart still works for this visit.
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && snapshot().mode === 'guest') {
      state = { ...snapshot(), lines: readLocal() };
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Runs backend calls one after another, so they reach it in the order made. */
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

/* ---------- backend cart ---------- */

/* eslint-disable @typescript-eslint/no-explicit-any -- backend JSON */
function fromBackend(cart: any): CartLine[] {
  const items: CartLine[] = (Array.isArray(cart?.items) ? cart.items : []).map((i: any) => {
    const vars = Array.isArray(i.selectedVariations) ? i.selectedVariations : [];
    const optionIds: number[] = vars.map((v: any) => Number(v.optionId)).filter((n: number) => n > 0);
    const discount = Math.min(100, Math.max(0, Number(i.product?.discount) || 0));
    return {
      key: lineKey(Number(i.productId), optionIds),
      kind: 'product' as const,
      productId: Number(i.productId),
      optionIds,
      name: i.product?.nameEnglish || 'Item',
      image: i.product?.imageUrl ?? null,
      unit: i.product?.unitType || '',
      optionsLabel: vars.map((v: any) => v.label).filter(Boolean).join(', ') || null,
      unitPrice: round2(Number(i.unitPrice) * (1 - discount / 100)),
      quantity: Number(i.quantity) || 1,
      notes: i.notes ?? null,
      remoteId: String(i.id),
    };
  });
  const bundles: CartLine[] = (Array.isArray(cart?.bundleItems) ? cart.bundleItems : []).map((b: any) => {
    const discount = Math.min(100, Math.max(0, Number(b.bundle?.discount) || 0));
    return {
      key: bundleKey(Number(b.bundleId)),
      kind: 'bundle' as const,
      bundleId: Number(b.bundleId),
      productId: 0,
      optionIds: [],
      name: b.bundle?.name || 'Bundle',
      image: b.bundle?.imageUrl ?? null,
      unit: 'Bundle',
      optionsLabel: null,
      unitPrice: round2(Number(b.bundle?.price ?? b.unitPrice) * (1 - discount / 100)),
      quantity: Number(b.quantity) || 1,
      notes: b.notes ?? null,
      remoteId: String(b.id),
    };
  });
  return [...items, ...bundles];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function reloadRemote() {
  const cart = await shopFetch<unknown>('x/carts');
  const lines = fromBackend(cart);
  saved.clear();
  for (const l of lines) saved.set(l.key, { remoteId: l.remoteId!, quantity: l.quantity, notes: l.notes ?? null });
  const custom = snapshot().lines.filter((l) => l.kind === 'custom');
  set({ lines: [...lines, ...custom] });
}

/** Adds a line to the account cart (the backend merges it with a matching line). */
function addRemote(l: CartLine) {
  return l.kind === 'bundle'
    ? shopFetch('x/carts/add-bundle', { method: 'POST', body: { bundleId: l.bundleId, quantity: l.quantity, notes: l.notes || undefined } })
    : shopFetch('x/carts/add-item', {
        method: 'POST',
        body: { productId: l.productId, quantity: l.quantity, selectedVariations: l.optionIds.map((optionId) => ({ optionId })), notes: l.notes || undefined },
      });
}

/** Makes the backend match one line of the cart as it is now. */
async function pushLine(key: string) {
  const line = snapshot().lines.find((l) => l.key === key);
  const known = saved.get(key);
  const base = key.startsWith('b-') ? 'x/carts/bundles' : 'x/carts/items';
  if (!line) {
    if (known) await shopFetch(`${base}/${known.remoteId}`, { method: 'DELETE' });
    saved.delete(key);
    return;
  }
  if (!known) {
    await addRemote(line);
    await reloadRemote(); // learn the new line's id and the backend's price
    return;
  }
  if (known.quantity !== line.quantity) {
    await shopFetch(`${base}/${known.remoteId}`, { method: 'PATCH', body: { quantity: line.quantity } });
    saved.set(key, { ...known, quantity: line.quantity });
  }
  const now = saved.get(key) ?? known;
  if ((now.notes ?? '') !== (line.notes ?? '')) {
    await shopFetch(`${base}/${known.remoteId}/notes`, { method: 'PATCH', body: { notes: line.notes ?? '' } });
    saved.set(key, { ...now, notes: line.notes ?? null });
  }
}

function schedule(key: string) {
  if (snapshot().mode !== 'account' || isCustom(key)) return;
  clearTimeout(timers.get(key));
  timers.set(
    key,
    setTimeout(() => {
      timers.delete(key);
      void enqueue(async () => {
        try {
          await pushLine(key);
        } catch (e) {
          set({ error: (e as Error).message || 'We couldn’t save that change. Your cart has been refreshed.' });
          await reloadRemote().catch(() => undefined);
        }
      });
    }, DEBOUNCE_MS),
  );
}

/** Signed in: move the browser cart into the account cart, then show the account cart. */
function attachAccount(id: number) {
  if (accountId === id && snapshot().mode === 'account') return;
  accountId = id;
  const local = snapshot().mode === 'guest' ? snapshot().lines : [];
  // Changed bundles stay in this browser: this account's, plus any just made while signed out.
  const custom = [...readCustom(id)];
  for (const l of local.filter((x) => x.kind === 'custom')) {
    const same = custom.find((c) => c.key === l.key);
    if (same) same.quantity = Math.min(MAX_QTY, same.quantity + l.quantity);
    else custom.push(l);
  }
  state = { ...snapshot(), mode: 'account', syncing: true, error: null, lines: custom };
  set({ lines: custom });
  void enqueue(async () => {
    let failed = 0;
    for (const l of local.filter((x) => x.kind !== 'custom')) {
      try {
        await addRemote(l);
      } catch {
        failed++;
      }
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // nothing to clear
    }
    try {
      await reloadRemote();
      set({ syncing: false, error: failed ? `${failed} item${failed === 1 ? '' : 's'} couldn’t be added to your account cart.` : null });
    } catch (e) {
      set({ syncing: false, lines: [...local.filter((x) => x.kind !== 'custom'), ...custom], error: (e as Error).message });
    }
  });
}

/** Signed out: back to an empty browser cart (the account cart stays on the account). */
function detachAccount() {
  if (snapshot().mode === 'guest') return;
  accountId = null;
  saved.clear();
  timers.forEach((t) => clearTimeout(t));
  timers.clear();
  state = { lines: EMPTY, mode: 'guest', syncing: false, error: null };
  set({ lines: EMPTY });
}

/* ---------- changes ---------- */

function add(line: Omit<CartLine, 'key' | 'quantity'>, quantity = 1) {
  const key = keyOf(line);
  track('cart_item_added', {
    productId: line.kind === 'bundle' || line.kind === 'custom' ? undefined : line.productId,
    bundleId: line.kind === 'bundle' || line.kind === 'custom' ? line.bundleId : undefined,
    kind: line.kind ?? 'product',
    name: line.name,
    price: line.unitPrice,
    quantity,
  });
  const prev = snapshot().lines;
  const found = prev.find((l) => l.key === key);
  set({
    lines: found
      ? prev.map((l) => (l.key === key ? { ...l, ...line, remoteId: l.remoteId, notes: l.notes, quantity: Math.min(MAX_QTY, l.quantity + quantity) } : l))
      : [...prev, { ...line, key, quantity: Math.min(MAX_QTY, quantity) }],
  });
  schedule(key);
}

function setQuantity(key: string, quantity: number) {
  const prev = snapshot().lines;
  if (quantity <= 0) {
    const gone = prev.find((l) => l.key === key);
    if (gone) track('cart_item_removed', { cartItemId: key, productId: gone.kind === 'product' || !gone.kind ? gone.productId : undefined, bundleId: gone.bundleId });
  }
  set({ lines: quantity <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)) });
  schedule(key);
}

function setNote(key: string, note: string) {
  set({ lines: snapshot().lines.map((l) => (l.key === key ? { ...l, notes: note.slice(0, 200) || null } : l)) });
  schedule(key);
}

function reprice(prices: Record<string, number>) {
  if (snapshot().mode !== 'guest') return;
  const lines = snapshot().lines;
  if (!lines.some((l) => prices[l.key] !== undefined && prices[l.key] !== l.unitPrice)) return;
  set({ lines: lines.map((l) => (prices[l.key] !== undefined ? { ...l, unitPrice: prices[l.key] } : l)) });
}

/** Empties the whole cart. Signed in, one call clears the account cart. */
function clear() {
  timers.forEach((t) => clearTimeout(t));
  timers.clear();
  const account = snapshot().mode === 'account';
  set({ lines: EMPTY });
  if (!account) return;
  void enqueue(async () => {
    try {
      await shopFetch('x/carts/clear', { method: 'DELETE' });
      saved.clear();
    } catch (e) {
      set({ error: (e as Error).message || 'We couldn’t empty your cart. Please try again.' });
      await reloadRemote().catch(() => undefined);
    }
  });
}

const noop = () => () => {};
const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const snap = useSyncExternalStore(subscribe, snapshot, () => SERVER_SNAPSHOT);
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const { user, ready: accountReady } = useAccount();

  useEffect(() => {
    if (!accountReady) return;
    if (user) attachAccount(user.id);
    else detachAccount();
  }, [user, accountReady]);

  const value = useMemo<CartState>(() => {
    const lines = snap.lines;
    return {
      ...snap,
      ready: ready && !snap.syncing,
      count: lines.reduce((t, l) => t + l.quantity, 0),
      subtotal: round2(lines.reduce((t, l) => t + l.unitPrice * l.quantity, 0)),
      quantityOf: (productId, optionIds) =>
        optionIds
          ? lines.find((l) => l.key === lineKey(productId, optionIds))?.quantity ?? 0
          : lines.filter((l) => l.kind !== 'bundle' && l.productId === productId).reduce((t, l) => t + l.quantity, 0),
      bundleQuantity: (bundleId) => lines.find((l) => l.key === bundleKey(bundleId))?.quantity ?? 0,
      add,
      setQuantity,
      setNote,
      clear,
      reprice,
      dismissError: () => set({ error: null }),
    };
  }, [snap, ready]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartState {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
