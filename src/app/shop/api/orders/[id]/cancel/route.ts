import { backend, fromOurPages, json, sessionToken } from '@/lib/shop/backend';
import { toShopOrder } from '@/lib/shop/orders';

// Cancels an order that hasn't been accepted yet (the backend checks), the same route the app uses.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const { id } = await ctx.params;
  if (!/^\d{1,10}$/.test(id)) return json({ message: 'Order not found' }, 404);
  const token = await sessionToken();
  if (!token) return json({ message: 'Please sign in first.', signIn: true }, 401);
  const r = await backend(`/orders/${id}/update-status`, { method: 'PATCH', body: { status: 'cancelled' }, token, timeoutMs: 45_000 });
  if (r.status >= 400) return json(r.data, r.status);
  const again = await backend(`/orders/${id}`, { token });
  return json({ order: again.status < 400 ? toShopOrder(again.data) : null });
}
