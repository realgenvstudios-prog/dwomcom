// A customer's order, in the shape the shop shows. The backend's order
// carries internal fields (rider pay, costs, keys): only what the customer
// should see is passed to the browser.

export const STEPS = [
  { id: 'placed', title: 'Order placed', body: 'We’ve received your order and will accept it shortly.' },
  { id: 'accepted', title: 'Order accepted', body: 'We’ve accepted your order and will start on it shortly.' },
  { id: 'sorting', title: 'Being packed', body: 'Your items are being picked and packed.' },
  { id: 'ready', title: 'Ready', body: 'Your order is packed and waiting for a rider.' },
  { id: 'rider on the way', title: 'On the way', body: 'Your rider is on the way to you.' },
  { id: 'rider has arrived', title: 'Rider has arrived', body: 'Your rider is at your address.' },
  { id: 'delivered', title: 'Delivered', body: 'Your order has been delivered. Enjoy!' },
] as const;

/** Same mapping as the app (trackOrderStatus.ts). */
export function normalizeStatus(status: string | null | undefined): string {
  const s = String(status ?? 'placed').toLowerCase().replace(/_/g, ' ').trim();
  const map: Record<string, string> = {
    placed: 'placed',
    accepted: 'accepted',
    sorting: 'sorting',
    ready: 'ready',
    'rider on the way': 'rider on the way',
    'on the way': 'rider on the way',
    'in transit': 'rider on the way',
    'rider has arrived': 'rider has arrived',
    'has arrived': 'rider has arrived',
    arrived: 'rider has arrived',
    delivered: 'delivered',
    cancelled: 'cancelled',
  };
  return map[s] ?? 'sorting';
}

export interface ShopOrderItem {
  productId: number;
  name: string;
  image: string | null;
  quantity: number;
  /** Paid per unit, after the product's discount. */
  unitPrice: number;
  total: number;
  optionIds: number[];
  optionsLabel: string | null;
  notes: string | null;
}

export interface ShopOrder {
  id: number;
  status: string;
  createdAt: string;
  deliveredAt: string | null;
  cancelledAt: string | null;
  paymentMethod: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  smallOrderFee: number;
  packagingFee: number;
  packagingName: string | null;
  couponDiscount: number;
  total: number;
  /** Extra to pay the rider on a card or MoMo order (items added later). */
  balanceAtDoor: number;
  riderNotes: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  address: { label: string | null; text: string } | null;
  rider: { name: string; phone: string | null; vehicle: string | null } | null;
  items: ShopOrderItem[];
  bundles: { bundleId: number; name: string; image: string | null; quantity: number; total: number }[];
  history: { status: string; at: string }[];
  /** The backend only lets a customer cancel before the order is accepted. */
  cancellable: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- backend JSON */
const n = (v: any) => {
  const x = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(x) ? x : 0;
};
const s = (v: any) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const r2 = (x: number) => Math.round(x * 100) / 100;

export function toShopOrder(o: any): ShopOrder {
  const status = normalizeStatus(o.status);
  const items: ShopOrderItem[] = (Array.isArray(o.OrderItem) ? o.OrderItem : []).map((i: any) => {
    const vars = Array.isArray(i.selectedVariations) ? i.selectedVariations : [];
    const unit = r2(n(i.unitPrice) * (1 - Math.min(100, Math.max(0, n(i.discount))) / 100));
    return {
      productId: n(i.productId ?? i.Product?.id),
      name: s(i.Product?.nameEnglish) ?? 'Item',
      image: s(i.Product?.imageUrl),
      quantity: n(i.quantity) || 1,
      unitPrice: unit,
      total: n(i.totalPrice),
      optionIds: vars.map((v: any) => n(v.optionId)).filter((x: number) => x > 0),
      optionsLabel: vars.map((v: any) => s(v.label)).filter(Boolean).join(', ') || null,
      notes: s(i.notes),
    };
  });
  const bundles = (Array.isArray(o.BundleOrderItem) ? o.BundleOrderItem : []).map((b: any) => ({
    bundleId: n(b.bundleId ?? b.Bundle?.id),
    name: s(b.Bundle?.name) ?? 'Bundle',
    image: s(b.Bundle?.imageUrl),
    quantity: n(b.quantity) || 1,
    total: n(b.totalPrice),
  }));
  const riderUser = o.Rider?.User;
  return {
    id: n(o.id),
    status,
    createdAt: String(o.createdAt ?? ''),
    deliveredAt: s(o.deliveredAt),
    cancelledAt: s(o.cancelledAt),
    paymentMethod: s(o.paymentMethod) ?? 'cash',
    paymentStatus: s(o.paymentStatus) ?? 'pending',
    subtotal: n(o.subtotal),
    deliveryFee: n(o.deliveryFee),
    serviceFee: n(o.serviceFee),
    smallOrderFee: n(o.smallOrderFee),
    packagingFee: n(o.packagingFee),
    packagingName: s(o.packagingName),
    couponDiscount: n(o.couponDiscount),
    total: n(o.total),
    balanceAtDoor: n(o.balanceAtDoor),
    riderNotes: s(o.riderNotes),
    recipientName: s(o.recipientName),
    recipientPhone: s(o.recipientPhone),
    address: o.Address ? { label: s(o.Address.label), text: s(o.Address.addressText) ?? '' } : null,
    rider: riderUser ? { name: s(riderUser.name) ?? 'Your rider', phone: s(riderUser.phoneNumber), vehicle: s(o.Rider?.vehicleType) } : null,
    items,
    bundles,
    history: (Array.isArray(o.StatusHistory) ? o.StatusHistory : []).map((h: any) => ({ status: normalizeStatus(h.status), at: String(h.changedAt ?? '') })),
    cancellable: status === 'placed',
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const isActive = (o: Pick<ShopOrder, 'status'>) => o.status !== 'delivered' && o.status !== 'cancelled';

export function statusLabel(status: string): string {
  if (status === 'cancelled') return 'Cancelled';
  return STEPS.find((x) => x.id === status)?.title ?? 'In progress';
}

export function paymentLabel(method: string, status: string): string {
  const m = method === 'cash' ? 'Cash on delivery' : method === 'momo' || method === 'mobile_money' ? 'Mobile money' : 'Card';
  if (method === 'cash') return status === 'completed' || status === 'paid' ? `${m}, paid` : m;
  return status === 'paid' || status === 'completed' ? `${m}, paid` : `${m}, ${status}`;
}
