import { backend, json, sessionToken } from '@/lib/shop/backend';
import { toShopOrder } from '@/lib/shop/orders';

// One order. The backend refuses anyone else's order.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^\d{1,10}$/.test(id)) return json({ message: 'Order not found' }, 404);
  const token = await sessionToken();
  if (!token) return json({ message: 'Please sign in to see this order.', signIn: true }, 401);
  const r = await backend(`/orders/${id}`, { token });
  if (r.status === 403 || r.status === 404) return json({ message: 'We couldn’t find that order on your account.' }, 404);
  if (r.status >= 400) return json(r.data, r.status);
  return json({ order: toShopOrder(r.data) });
}
