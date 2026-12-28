import { backend, fromOurPages, json } from '@/lib/shop/backend';
import { ghanaPhone } from '@/lib/shop/phone';

// Sends the sign-in code. For a number with no account yet the backend says
// so, and the page asks for a name and sends a sign-up code instead.
export async function POST(req: Request) {
  if (!fromOurPages(req)) return json({ message: 'Not allowed' }, 403);
  const body = (await req.json().catch(() => ({}))) as { phone?: string; flow?: string };
  const phone = ghanaPhone(String(body.phone ?? ''));
  if (!phone) return json({ message: 'Enter a Ghana mobile number, like 024 412 3456.' }, 400);
  const flow = body.flow === 'signup' ? 'signup' : 'login';
  const r = await backend('/auth/otp/send', { method: 'POST', body: { phoneNumber: phone, flow } });
  const message = String((r.data as { message?: unknown })?.message ?? '');
  if (r.status >= 400) {
    const noAccount = /no account found/i.test(message);
    const taken = /already registered/i.test(message);
    return json({ message: message || 'We could not send a code. Please try again.', noAccount, taken, phone }, r.status);
  }
  return json({ sent: true, phone, flow });
}
