import { round2 } from './format';
import type { ShopOptionGroup } from './types';

// Mirrors the backend's line pricing (dwom-backend src/orders/line-pricing.ts)
// for display only. What a customer is charged always comes from the backend.

/** The options a product starts with: each required choice's default (or first) option. */
export function defaultSelection(groups: ShopOptionGroup[]): number[] {
  const ids: number[] = [];
  for (const g of groups) {
    if (!g.required || g.options.length === 0) continue;
    ids.push((g.options.find((o) => o.isDefault) ?? g.options[0]).id);
  }
  return ids;
}

/** Price of one unit with these options, before the product discount. */
export function unitPrice(base: number, groups: ShopOptionGroup[], selected: number[]): number {
  const chosen = groups.flatMap((g) => g.options.filter((o) => selected.includes(o.id)));
  if (chosen.length === 0) return round2(base);
  const multipliers = chosen.filter((o) => o.priceMultiplier != null);
  const extras = chosen.reduce((t, o) => t + (o.extraCharge || 0), 0);
  const sized = multipliers.length ? multipliers.reduce((t, o) => t + base * (o.priceMultiplier as number), 0) : base;
  return round2(sized + extras);
}

export function discounted(price: number, discount: number): number {
  const d = Math.min(100, Math.max(0, discount || 0));
  return round2(price * (1 - d / 100));
}
