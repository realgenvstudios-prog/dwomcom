import { NextResponse } from 'next/server';
import { backend, clearSession, fromOurPages, json, sessionToken } from '@/lib/shop/backend';

// Ends the session on the backend too, so the token can't be reused.
export async function POST(req: Request) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const token = await sessionToken();
  if (token) await backend('/auth/logout', { method: 'POST', token });
  const res = NextResponse.json({ ok: true });
  clearSession(res);
  return res;
}
