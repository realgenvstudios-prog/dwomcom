'use client';

// What shoppers do on the website, recorded with the same event names the
// app uses (backend src/analytics/EVENT_TAXONOMY.md), so the admin's
// Analytics shows both together, with a filter for each. Batched, and sent
// through this site's /shop/api/events, which adds who is signed in from
// the session cookie (the browser can't claim to be someone else).

type Props = Record<string, string | number | boolean | null | undefined>;

const SESSION_KEY = 'dwom_web_session';
const IDLE_MS = 30 * 60 * 1000; // a new session after 30 minutes away, like most analytics
const FLUSH_MS = 4000;
const MAX_BATCH = 25;

const queue: { name: string; properties: Props; occurredAt: string }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function sessionId(): string {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as { id: string; at: number } | null;
    const now = Date.now();
    const id = raw && now - raw.at < IDLE_MS ? raw.id : `web-${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: now }));
    return id;
  } catch {
    return 'web-no-storage';
  }
}

function send(useBeacon: boolean) {
  if (queue.length === 0) return;
  const batch = queue.splice(0, MAX_BATCH);
  const body = JSON.stringify({ sessionId: sessionId(), events: batch });
  if (useBeacon && navigator.sendBeacon) {
    navigator.sendBeacon('/shop/api/events', new Blob([body], { type: 'application/json' }));
  } else {
    void fetch('/shop/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
  }
  if (queue.length) schedule();
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    send(false);
  }, FLUSH_MS);
}

/** Records one thing a shopper did. Never throws, never blocks the page. */
export function track(name: string, properties: Props = {}) {
  if (typeof window === 'undefined') return;
  try {
    if (!listening) {
      listening = true;
      // Leaving the page: send what's left, in a way the browser finishes even after it closes.
      addEventListener('pagehide', () => send(true));
      document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && send(true));
    }
    queue.push({ name, properties, occurredAt: new Date().toISOString() });
    if (queue.length >= MAX_BATCH) send(false);
    else schedule();
  } catch {
    // analytics must never break shopping
  }
}

const recentSearches = new Map<string, number>();
/** A search, counted once per query a minute (typing, then pressing Enter, is one search). */
export function trackSearch(query: string, resultCount: number, where: 'instant' | 'results_page') {
  const q = query.trim().toLowerCase().slice(0, 80);
  if (q.length < 2) return;
  const last = recentSearches.get(q);
  if (last && Date.now() - last < 60_000) return;
  recentSearches.set(q, Date.now());
  track('search_performed', { query: q, resultCount, where });
}

/** The kind of shop page a path is, for "screen_viewed". */
export function screenName(path: string): string {
  if (path === '/shop') return 'shop_home';
  const m = /^\/shop\/([^/?]+)(\/[^/?]+)?/.exec(path);
  if (!m) return 'other';
  const map: Record<string, string> = { c: 'category', p: 'product', b: 'bundle', bundles: 'bundles', search: 'search', cart: 'cart', checkout: 'checkout', signin: 'sign_in', orders: m[2] ? 'order' : 'orders' };
  return map[m[1]] ?? m[1];
}

// Errors go to the same analytics as everything else, so they can be seen
// without adding an error-tracking script to every page. A few per page load
// at most, and long digit runs (a phone number in a message) are blanked.
let reported = 0;
export function reportError(kind: string, error: unknown, extra: Props = {}) {
  if (typeof window === 'undefined' || reported >= 5) return;
  reported += 1;
  const e = error as { message?: unknown; name?: unknown; digest?: unknown } | null;
  const clean = (v: unknown, n: number) => String(v ?? '').replace(/\d{7,}/g, '#').slice(0, n);
  track('web_error', {
    kind,
    name: clean(e?.name, 60),
    message: clean(e?.message ?? error, 200),
    digest: e?.digest ? clean(e.digest, 40) : undefined,
    path: location.pathname.slice(0, 120),
    ...extra,
  });
}
