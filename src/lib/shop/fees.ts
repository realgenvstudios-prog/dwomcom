import { round2 } from './format';

// Same rule as the server (SettingsService.calculateSmallOrderFee) and the
// app: small orders aren't refused, they pay a fee that tops items +
// delivery + service (after any promo code) up to the minimum. With a
// GH₵ 50 minimum, a GH₵ 38 order pays GH₵ 12. Checkout works it out again
// on the server; this is what the cart shows.
export function smallOrderFee(orderValue: number, minimum: number): number {
  return round2(Math.max(0, minimum - orderValue));
}

export interface Estimate {
  items: number;
  service: number;
  /** null until an address tells us the zone's fee. */
  delivery: number | null;
  smallOrder: number;
  total: number;
  /** How much more in items would avoid the small-order fee (0 when none applies). */
  toAvoidFee: number;
}

export function estimate(items: number, s: { serviceFee: number; minimumOrder: number }, delivery: number | null): Estimate {
  const service = items > 0 ? s.serviceFee : 0;
  const base = items + service + (delivery ?? 0);
  // Without a delivery fee yet we can't know the fee for sure; show the
  // most it could be only once delivery is known.
  const smallOrder = items > 0 && delivery !== null ? smallOrderFee(base, s.minimumOrder) : 0;
  return {
    items: round2(items),
    service: round2(service),
    delivery,
    smallOrder,
    total: round2(base + smallOrder),
    toAvoidFee: items > 0 ? round2(Math.max(0, s.minimumOrder - base)) : 0,
  };
}
