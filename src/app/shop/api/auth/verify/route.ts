import { NextResponse } from 'next/server';
import { backend, fromOurPages, json, setSession } from '@/lib/shop/backend';
import { validEmail } from '@/lib/shop/email';
import { ghanaPhone } from '@/lib/shop/phone';

// Checks the code. On success the session goes into an httpOnly cookie:
// the token never reaches page scripts.
export async function POST(req: Request) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const body = (await req.json().catch(() => ({}))) as { phone?: string; code?: string; flow?: string; name?: string; email?: string };
  const phone = ghanaPhone(String(body.phone ?? ''));
  const code = String(body.code ?? '').replace(/\D/g, '');
  if (!phone || code.length < 4) return json({ message: 'Enter the code we sent you.' }, 400);
  const flow = body.flow === 'signup' ? 'signup' : 'login';
  const name = flow === 'signup' ? String(body.name ?? '').trim().slice(0, 80) || undefined : undefined;
  const email = flow === 'signup' ? validEmail(body.email) : null;
  if (flow === 'signup' && !email) return json({ message: 'Please go back and enter a valid email address.' }, 400);
  const r = await backend('/auth/otp/verify', { method: 'POST', body: { phoneNumber: phone, code, flow, name, email: email ?? undefined } });
  const data = r.data as { accessToken?: string; user?: Record<string, unknown>; message?: string };
  if (r.status >= 400 || !data?.accessToken) {
    return json({ message: data?.message || 'That code didn’t work. Check it and try again.' }, r.status >= 400 ? r.status : 400);
  }
  const u = data.user ?? {};
  const res = NextResponse.json({ user: { id: u.id, name: u.name ?? null, phone: u.phoneNumber ?? phone } }, { headers: { 'Cache-Control': 'no-store' } });
  setSession(res, data.accessToken);
  return res;
}
