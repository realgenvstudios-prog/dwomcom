import { backend, fromOurPages, json, sessionToken } from '@/lib/shop/backend';

// Passes a signed-in shopper's request to the backend, with their session.
// Only these routes are allowed: nothing else on the backend can be reached
// through the website.
// Placing an order does a lot on the server (pricing, zones, coupons,
// Paystack): it gets longer than the usual 30 seconds.
const SLOW = 45_000;
const ALLOWED: { method: string; path: RegExp; auth: boolean; timeoutMs?: number }[] = [
  { method: 'GET', path: /^addresses$/, auth: true },
  { method: 'POST', path: /^addresses$/, auth: true },
  { method: 'PATCH', path: /^addresses\/\d+$/, auth: true },
  { method: 'DELETE', path: /^addresses\/\d+$/, auth: true },
  { method: 'PATCH', path: /^addresses\/\d+\/default$/, auth: true },
  { method: 'GET', path: /^delivery\/check$/, auth: false },
  { method: 'GET', path: /^delivery\/check-address\/\d+$/, auth: true },
  { method: 'GET', path: /^geo\/(autocomplete|place|reverse)$/, auth: true },
  { method: 'GET', path: /^carts$/, auth: true },
  { method: 'POST', path: /^carts\/add-(item|bundle)$/, auth: true },
  { method: 'PATCH', path: /^carts\/(items|bundles)\/\d+(\/notes)?$/, auth: true },
  { method: 'DELETE', path: /^carts\/(items|bundles)\/\d+$/, auth: true },
  { method: 'DELETE', path: /^carts\/clear$/, auth: true },
  { method: 'GET', path: /^packaging$/, auth: false },
  { method: 'POST', path: /^coupons\/validate\/[A-Za-z0-9_-]{1,40}$/, auth: true },
  { method: 'POST', path: /^orders\/initialize-payment$/, auth: true, timeoutMs: SLOW },
  { method: 'POST', path: /^orders\/confirm-payment$/, auth: true, timeoutMs: SLOW },
  { method: 'POST', path: /^orders\/recover-payment$/, auth: true, timeoutMs: SLOW },
  { method: 'GET', path: /^payments\/verify\/[A-Za-z0-9_-]{6,80}$/, auth: true, timeoutMs: SLOW },
  { method: 'POST', path: /^carts\/checkout$/, auth: true, timeoutMs: SLOW },
  // The delete-account page. All three act on the signed-in person only.
  { method: 'GET', path: /^account\/deletion-requests\/me$/, auth: true },
  { method: 'POST', path: /^account\/request-deletion\/self$/, auth: true },
  { method: 'POST', path: /^account\/deletion-requests\/me\/cancel$/, auth: true },
];

async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const path = (await ctx.params).path.join('/');
  const rule = ALLOWED.find((r) => r.method === req.method && r.path.test(path));
  if (!rule) return json({ message: 'Not found' }, 404);
  const token = await sessionToken();
  if (rule.auth && !token) return json({ message: 'Please sign in first.', signIn: true }, 401);
  const search = new URL(req.url).search;
  const body = req.method === 'GET' || req.method === 'DELETE' ? undefined : await req.json().catch(() => undefined);
  const r = await backend(`/${path}${search}`, { method: req.method, body, token, timeoutMs: rule.timeoutMs });
  if (r.status === 401) return json({ message: 'Please sign in again.', signIn: true }, 401);
  return json(r.data, r.status);
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
