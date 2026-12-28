import { NextResponse } from 'next/server';
import { backend, fromOurPages, json, setSession } from '@/lib/shop/backend';
import { validEmail } from '@/lib/shop/email';
import { ghanaPhone } from '@/lib/shop/phone';

// "Still no code?" as in the app: ask the team to call, check in until they
// confirm the help code, or cancel. Once confirmed, the session goes into
// the httpOnly cookie, the same as after typing a code.
export async function POST(req: Request) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  if (body.action === 'ask') {
    const phone = ghanaPhone(String(body.phone ?? ''));
    if (!phone) return json({ message: 'Enter a Ghana mobile number, like 024 412 3456.' }, 400);
    const flow = body.flow === 'signup' ? 'signup' : 'login';
    const email = validEmail(body.email);
    if (flow === 'signup' && !email) return json({ message: 'Please enter a valid email address.' }, 400);
    const profile = flow === 'signup' ? { name: String(body.name ?? '').trim().slice(0, 80), email } : {};
    const r = await backend('/auth/otp/help', { method: 'POST', body: { phoneNumber: phone, flow, ...profile } });
    return json(r.data, r.status);
  }

  const id = Number(body.requestId);
  const deviceKey = String(body.deviceKey ?? '');
  if (!Number.isInteger(id) || id <= 0 || !/^[0-9a-f]{64}$/.test(deviceKey)) return json({ message: 'Not your request' }, 400);
  const action = body.action === 'cancel' ? 'cancel' : 'status';
  const r = await backend(`/auth/otp/help/${id}/${action}`, { method: 'POST', body: { deviceKey } });
  const d = (r.data ?? {}) as { status?: string; message?: string; accessToken?: string; user?: Record<string, unknown> };
  if (r.status >= 400) return json({ message: d.message }, r.status);
  if (!d.accessToken) return json({ status: d.status, message: d.message });
  const u = d.user ?? {};
  const res = NextResponse.json({ status: 'signed_in', user: { id: u.id, name: u.name ?? null, phone: u.phoneNumber ?? null } }, { headers: { 'Cache-Control': 'no-store' } });
  setSession(res, d.accessToken);
  return res;
}
