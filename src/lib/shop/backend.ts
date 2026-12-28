// Server-only: talks to the DWOM backend for a signed-in shopper.
//
// The shopper's session token lives in an httpOnly cookie that page
// scripts can't read. Browser code calls this site's own /shop/api routes,
// which attach the token here and pass the request on. The backend also
// gets the shopper's own address (with WEB_PROXY_KEY, see the backend's
// common/client-ip.ts) so rate limits count per shopper, not per server.
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_URL } from './catalog';

export const SESSION_COOKIE = 'dwom_session';
/** The backend's tokens last 30 days; the cookie lasts as long. */
const SESSION_DAYS = 30;

export async function sessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value || null;
}

export function setSession(res: NextResponse, token: string) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSession(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
}

async function shopperIp(): Promise<string | null> {
  const h = await headers();
  return h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || null;
}

export interface BackendResult {
  status: number;
  data: unknown;
}

/** One call to the backend, with the session (if any) and the shopper's address. */
export async function backend(path: string, init: { method?: string; body?: unknown; token?: string | null; timeoutMs?: number } = {}): Promise<BackendResult> {
  const h: Record<string, string> = { Accept: 'application/json', 'X-App-Platform': 'web' };
  if (init.body !== undefined) h['Content-Type'] = 'application/json';
  if (init.token) h.Authorization = `Bearer ${init.token}`;
  const ip = await shopperIp();
  if (process.env.WEB_PROXY_KEY && ip) {
    h['X-DWOM-Web-Key'] = process.env.WEB_PROXY_KEY;
    h['X-DWOM-Client-IP'] = ip;
  }
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers: h,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text.slice(0, 200) };
    }
    return { status: res.status, data };
  } catch (e) {
    const timedOut = (e as Error)?.name === 'TimeoutError';
    return { status: timedOut ? 504 : 502, data: { message: timedOut ? 'This is taking longer than usual. Please try again.' : 'We could not reach DWOM just now. Please try again.' } };
  }
}

/**
 * Requests from this site's pages carry this header. Another site can't add
 * it without the browser asking first, which stops cross-site form tricks.
 */
export function fromOurPages(req: Request): boolean {
  return req.headers.get('x-dwom-shop') === '1';
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
