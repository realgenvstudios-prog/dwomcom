import { backend, json, sessionToken } from '@/lib/shop/backend';

// Shopper events from the website, passed to the backend's analytics.
// Who's signed in comes from the session cookie, never from the browser.
// Only known event names and small, flat properties get through.
const NAMES = new Set([
  'screen_viewed',
  'product_viewed',
  'search_performed',
  'cart_item_added',
  'cart_item_removed',
  'checkout_started',
  'checkout_failed',
  'otp_requested',
  'otp_verified',
  'otp_failed',
  'otp_help_asked',
  'otp_help_signed_in',
  'signup_completed',
  'web_error',
]);
const DAY = 24 * 60 * 60 * 1000;

function userIdFrom(token: string | null): number | undefined {
  if (!token) return undefined;
  try {
    // Our own httpOnly cookie, set when the backend signed them in; only used to label events.
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { sub?: unknown };
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? id : undefined;
  } catch {
    return undefined;
  }
}

function clean(props: unknown): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  if (!props || typeof props !== 'object') return out;
  for (const [k, v] of Object.entries(props as Record<string, unknown>).slice(0, 12)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 160);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'boolean' || v === null) out[k] = v;
  }
  return out;
}

export async function POST(req: Request) {
  // Same site only (sendBeacon can't add our usual header, so check where it came from instead).
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return json({ accepted: 0 }, 403);
  const body = (await req.json().catch(() => null)) as { sessionId?: unknown; events?: unknown } | null;
  const sessionId = typeof body?.sessionId === 'string' && /^[\w-]{6,80}$/.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId || !Array.isArray(body?.events)) return json({ accepted: 0 }, 400);
  const userId = userIdFrom(await sessionToken());
  const now = Date.now();
  const events = (body.events as unknown[])
    .slice(0, 25)
    .map((e) => e as { name?: unknown; properties?: unknown; occurredAt?: unknown })
    .filter((e) => typeof e.name === 'string' && NAMES.has(e.name))
    .map((e) => {
      const at = typeof e.occurredAt === 'string' ? Date.parse(e.occurredAt) : NaN;
      return {
        name: e.name as string,
        userId,
        sessionId,
        source: 'web',
        platform: 'web',
        appVersion: 'web',
        properties: clean(e.properties),
        occurredAt: new Date(Number.isFinite(at) && Math.abs(at - now) < DAY ? at : now).toISOString(),
      };
    });
  if (events.length === 0) return json({ accepted: 0 });
  const r = await backend('/analytics/events', { method: 'POST', body: { events }, timeoutMs: 10_000 });
  return json({ accepted: (r.data as { accepted?: number })?.accepted ?? 0 }, r.status >= 400 ? 202 : 200);
}
