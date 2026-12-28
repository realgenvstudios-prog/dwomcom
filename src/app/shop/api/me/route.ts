import { NextResponse } from 'next/server';
import { backend, clearSession, json, sessionToken } from '@/lib/shop/backend';

// Who's signed in, or null. A session the backend no longer accepts is cleared.
export async function GET() {
  const token = await sessionToken();
  if (!token) return json({ user: null });
  const r = await backend('/auth/profile', { token, timeoutMs: 20_000 });
  if (r.status === 401 || r.status === 403) {
    const res = NextResponse.json({ user: null }, { headers: { 'Cache-Control': 'no-store' } });
    clearSession(res);
    return res;
  }
  if (r.status >= 400) return json({ user: null, unknown: true }, 200); // backend asleep: don't sign them out
  const u = r.data as { id?: number; name?: string | null; phoneNumber?: string; email?: string | null };
  return json({ user: { id: u.id, name: u.name ?? null, phone: u.phoneNumber ?? null, email: u.email ?? null } });
}
