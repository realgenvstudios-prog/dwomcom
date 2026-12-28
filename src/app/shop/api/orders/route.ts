import { backend, json, sessionToken } from '@/lib/shop/backend';
import { toShopOrder } from '@/lib/shop/orders';

// The signed-in customer's orders, newest first, in the shop's safe shape.
export async function GET() {
  const token = await sessionToken();
  if (!token) return json({ message: 'Please sign in first.', signIn: true }, 401);
  const r = await backend('/orders', { token });
  if (r.status >= 400) return json(r.data, r.status);
  const raw = Array.isArray(r.data) ? r.data : ((r.data as { data?: unknown[] })?.data ?? []);
  const orders = raw.map(toShopOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return json({ orders });
}
