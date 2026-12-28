// Server-only: reads the catalog from the DWOM backend and turns it into the
// shop's own shapes. Pages that use it are rebuilt in the background every
// few minutes, so visitors get fast pages and admin changes show up quickly.

import { defaultSelection, discounted, unitPrice } from './pricing';
import type { ShopBundle, ShopCategory, ShopZone, ShopOptionGroup, ShopProduct, ShopSettings, StockStatus } from './types';
import { round2, slugify } from './format';

export const API_URL = (process.env.DWOM_API_URL || 'https://dwom-backend.onrender.com').replace(/\/+$/, '');

/** How long a page may show the catalog before it's refreshed, in seconds. */
export const CATALOG_TTL = 300;

// The backend sleeps on Render when it's quiet, takes a while to wake, and
// can blip for a moment while a new version goes live. Wait and try again a
// few times before giving up: a failure while the site is being built would
// stop the whole deploy, and a live page keeps its last good copy anyway.
const ATTEMPTS = 4;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get<T>(path: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    if (attempt > 0) await pause(1500 * attempt);
    try {
      const res = await fetch(`${API_URL}${path}`, {
        next: { revalidate: CATALOG_TTL, tags: ['catalog'] },
        headers: { Accept: 'application/json', 'X-App-Platform': 'web' },
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) return (await res.json()) as T;
      lastError = new Error(`${path} answered ${res.status}`);
      if (res.status < 500) break;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- backend JSON, narrowed field by field below */
const num = (v: any, fallback = 0) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};
const text = (v: any) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const stockOf = (v: any): StockStatus => (v === 'low_stock' || v === 'out_of_stock' ? v : 'in_stock');

function toGroups(raw: any): ShopOptionGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g: any) => ({
      id: num(g.id),
      name: text(g.name) ?? 'Options',
      type: text(g.type) ?? 'choice',
      required: g.required !== false,
      options: (Array.isArray(g.options) ? g.options : []).map((o: any) => ({
        id: num(o.id),
        label: text(o.label) ?? '',
        priceMultiplier: o.priceMultiplier == null ? null : num(o.priceMultiplier, 1),
        extraCharge: num(o.extraCharge),
        isDefault: !!o.isDefault,
      })),
    }))
    .filter((g) => g.options.length > 0);
}

export function toProduct(p: any): ShopProduct {
  const name = text(p.nameEnglish) ?? 'Product';
  const local = text(p.nameLocal);
  const groups = toGroups(p.VariationGroup);
  const selection = defaultSelection(groups);
  const price = unitPrice(num(p.pricePerUnit), groups, selection);
  const defaultLabel =
    groups
      .filter((g) => g.required)
      .map((g) => g.options.find((o) => selection.includes(o.id))?.label)
      .filter(Boolean)
      .join(', ') || null;
  const discount = Math.min(100, Math.max(0, num(p.discount)));
  return {
    id: num(p.id),
    slug: slugify(name, num(p.id)),
    name,
    localName: local && local.toLowerCase() !== name.toLowerCase() ? local : null,
    description: text(p.description),
    image: text(p.imageUrl),
    unit: text(p.unitType) ?? 'Unit',
    basePrice: num(p.pricePerUnit),
    price,
    discount,
    finalPrice: discounted(price, discount),
    categoryId: num(p.categoryId ?? p.Category?.id),
    stock: stockOf(p.stockStatus),
    seasonal: !!p.seasonal,
    optionGroups: groups,
    defaultLabel,
    categoryName: text(p.Category?.name) ?? '',
  };
}

function toCategory(c: any): ShopCategory {
  const name = text(c.name) ?? 'Category';
  return {
    id: num(c.id),
    slug: slugify(name, num(c.id)),
    name,
    description: text(c.description),
    image: text(c.imageUrl),
    sortOrder: num(c.sortOrder),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function getProducts(): Promise<ShopProduct[]> {
  const raw = await get<unknown>('/products');
  return (Array.isArray(raw) ? raw : []).map(toProduct).filter((p) => p.id > 0);
}

export async function getCategories(): Promise<ShopCategory[]> {
  const raw = await get<unknown>('/categories');
  return (Array.isArray(raw) ? raw : [])
    .map(toCategory)
    .filter((c) => c.id > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

/** One product by id, or null. Read from the cached catalog, so it costs nothing extra. */
export async function getProduct(id: number): Promise<ShopProduct | null> {
  return (await getProducts()).find((p) => p.id === id) ?? null;
}

export async function getCategory(id: number): Promise<ShopCategory | null> {
  return (await getCategories()).find((c) => c.id === id) ?? null;
}

/** What's sellable first: in stock, then low stock, then sold out. */
export const stockRank = (p: ShopProduct) => (p.stock === 'in_stock' ? 0 : p.stock === 'low_stock' ? 1 : 2);

function toBundle(b: any): ShopBundle { // eslint-disable-line @typescript-eslint/no-explicit-any
  const name = text(b.name) ?? 'Bundle';
  const price = num(b.price);
  const discount = Math.min(100, Math.max(0, num(b.discount)));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items = (Array.isArray(b.BundleItem) ? b.BundleItem : []).map((i: any) => {
    const itemName = text(i.productName) ?? text(i.Product?.nameEnglish) ?? 'Item';
    const productId = num(i.productId);
    return {
      productId,
      slug: slugify(itemName, productId),
      name: itemName,
      quantity: Math.max(1, num(i.quantity, 1)),
      image: text(i.productImage) ?? text(i.Product?.imageUrl),
      unitPrice: num(i.unitPrice),
      lineTotal: num(i.totalItemPrice),
    };
  });
  return {
    id: num(b.id),
    slug: slugify(name, num(b.id)),
    name,
    description: text(b.description),
    image: text(b.imageUrl),
    price,
    discount,
    // Same rounding as the backend's checkout.
    finalPrice: round2(price * (1 - discount / 100)),
    itemsTotal: round2(items.reduce((t: number, i: { lineTotal: number }) => t + i.lineTotal, 0)),
    items,
  };
}

export async function getBundles(): Promise<ShopBundle[]> {
  const raw = await get<unknown>('/bundles');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (Array.isArray(raw) ? raw : []).filter((b: any) => b?.active !== false).map(toBundle).filter((b) => b.id > 0 && b.items.length > 0);
}

/** Active delivery zones: name and fee only (never their shapes). */
export async function getZones(): Promise<ShopZone[]> {
  const raw = await get<unknown>('/delivery/zones');
  /* eslint-disable @typescript-eslint/no-explicit-any -- backend JSON */
  return (Array.isArray(raw) ? raw : [])
    .filter((z: any) => z && z.isActive !== false && text(z.name))
    .map((z: any) => ({ id: num(z.id), slug: slugify(text(z.name)!, num(z.id)), name: text(z.name)!, deliveryFee: num(z.deliveryFee) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

export async function getPopularIds(): Promise<number[]> {
  try {
    const raw = await get<unknown>('/products/popular');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (Array.isArray(raw) ? raw : []).map((p: any) => num(p.id ?? p.productId)).filter((id) => id > 0);
  } catch {
    return [];
  }
}

export async function getSettings(): Promise<ShopSettings> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = await get<any>('/settings');
  return {
    minimumOrder: num(s?.minimumOrderValue),
    serviceFee: num(s?.defaultServiceFee),
    deliveryFee: num(s?.defaultDeliveryFee),
    closed: !!s?.isServiceClosed,
    closedMessage: text(s?.serviceClosedMessage),
    supportPhone: text(s?.supportPhone),
  };
}
