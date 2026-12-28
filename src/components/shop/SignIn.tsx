'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useAccount, type ShopUser } from './AccountProvider';
import SignInHelp from './SignInHelp';
import { ShopError, shopFetch } from '@/lib/shop/client';
import { validEmail } from '@/lib/shop/email';
import { ghanaPhone, prettyPhone } from '@/lib/shop/phone';
import { track } from '@/lib/shop/track';

type Step = 'phone' | 'name' | 'code';
const RESEND_AFTER = 30;

// One way in for everyone: a phone number, then a code by SMS. New
// customers are asked their name and email first. The same account works in the app.
export default function SignIn({ next }: { next: string }) {
  const router = useRouter();
  const { setUser } = useAccount();
  const [step, setStep] = useState<Step>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [undelivered, setUndelivered] = useState(false);
  const [code, setCode] = useState('');
  const [flow, setFlow] = useState<'login' | 'signup'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  const send = async (f: 'login' | 'signup', number: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await shopFetch<{ delivered?: boolean }>('auth/send', { method: 'POST', body: { phone: number, flow: f, email: f === 'signup' ? email.trim() : undefined } });
      setUndelivered(r.delivered === false);
      track('otp_requested', { flow: f, resend: step === 'code' });
      setFlow(f);
      setCode('');
      setStep('code');
      setWait(RESEND_AFTER);
    } catch (e) {
      const data = e instanceof ShopError ? e.data : {};
      if (f === 'login' && data.noAccount) {
        setStep('name'); // a new customer: ask their name and email, then send a sign-up code
      } else if (f === 'signup' && data.taken) {
        await send('login', number);
        return;
      } else {
        setError((e as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const p = ghanaPhone(phoneInput);
    if (!p) return setError('Enter a Ghana mobile number, like 024 412 3456.');
    setPhone(p);
    void send('login', p);
  };

  const submitName = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Tell us your name, so the rider knows who to ask for.');
    if (!validEmail(email)) return setError('Enter a valid email address, like ama@gmail.com.');
    void send('signup', phone!);
  };

  const enter = (user: ShopUser) => {
    setUser(user);
    router.replace(next);
    router.refresh();
  };

  const verify = async (value: string) => {
    if (busy || value.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const r = await shopFetch<{ user: ShopUser }>('auth/verify', { method: 'POST', body: { phone, code: value, flow, name: flow === 'signup' ? name.trim() : undefined, email: flow === 'signup' ? email.trim() : undefined } });
      track('otp_verified', { flow });
      if (flow === 'signup') track('signup_completed');
      enter(r.user);
    } catch (e) {
      track('otp_failed', { flow, reason: (e as Error).message.slice(0, 80) });
      setError((e as Error).message);
      setCode('');
      codeRef.current?.focus();
      setBusy(false);
    }
  };

  const input = 'h-14 w-full rounded-2xl border border-hairline bg-white px-4 text-[17px] text-ink placeholder:text-[#a3a29e] focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
  const primary = 'flex h-14 w-full items-center justify-center gap-2 rounded-full bg-ink text-[17px] font-semibold text-white transition active:scale-[.98] disabled:bg-[#d9d7d2] disabled:text-[#8a8a8e]';

  return (
    <div className="mx-auto w-full max-w-[420px]">
      {step !== 'phone' ? (
        <button
          type="button"
          onClick={() => {
            setStep(step === 'code' && flow === 'signup' ? 'name' : 'phone');
            setError(null);
          }}
          className="-ml-2 mb-4 flex h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-medium text-ink hover:bg-black/5"
        >
          <ArrowLeft size={20} /> Back
        </button>
      ) : null}

      {step === 'phone' ? (
        <form onSubmit={submitPhone} noValidate>
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">Sign in or create an account</h1>
          <p className="mt-2 text-[16px] text-subtle">We&rsquo;ll text you a code. The same account works in the DWOM app.</p>
          <label htmlFor="phone" className="mt-7 block text-[14px] font-medium text-ink">
            Phone number
          </label>
          <div className="mt-2 flex gap-2">
            <span className="grid h-14 shrink-0 place-items-center rounded-2xl bg-[#f3f2ef] px-4 text-[17px] text-ink">+233</span>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="024 412 3456"
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                setError(null);
              }}
              className={input}
              aria-invalid={!!error}
              aria-describedby={error ? 'signin-error' : undefined}
            />
          </div>
          {error ? (
            <p id="signin-error" role="alert" className="mt-3 text-[14px] text-brand-deep">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy || !phoneInput.trim()} className={`${primary} mt-6`}>
            {busy ? <Loader2 className="animate-spin" size={20} /> : 'Continue'}
          </button>
        </form>
      ) : null}

      {step === 'name' ? (
        <form onSubmit={submitName} noValidate>
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">Welcome to DWOM</h1>
          <p className="mt-2 text-[16px] text-subtle">You&rsquo;re new here. Tell us who you are and we&rsquo;ll create your account.</p>
          <label htmlFor="name" className="mt-7 block text-[14px] font-medium text-ink">
            Your name
          </label>
          <input
            id="name"
            autoComplete="name"
            autoFocus
            placeholder="Ama Mensah"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            className={`${input} mt-2`}
            aria-invalid={!!error && name.trim().length < 2}
          />
          <label htmlFor="email" className="mt-5 block text-[14px] font-medium text-ink">
            Email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            required
            placeholder="ama@gmail.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            className={`${input} mt-2`}
            aria-invalid={!!error && name.trim().length >= 2}
          />
          {error ? (
            <p role="alert" className="mt-3 text-[14px] text-brand-deep">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy || !name.trim() || !email.trim()} className={`${primary} mt-6`}>
            {busy ? <Loader2 className="animate-spin" size={20} /> : 'Send my code'}
          </button>
          <p className="mt-4 text-[13px] leading-relaxed text-subtle">
            By continuing you agree to DWOM&rsquo;s{' '}
            <a href="/terms" className="underline">
              terms
            </a>{' '}
            and{' '}
            <a href="/privacy" className="underline">
              privacy policy
            </a>
            .
          </p>
        </form>
      ) : null}

      {step === 'code' && phone ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify(code);
          }}
          noValidate
        >
          <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">Enter your code</h1>
          <p className="mt-2 text-[16px] text-subtle">
            {undelivered ? (
              <>
                We couldn&rsquo;t text <span className="font-medium text-ink">{prettyPhone(phone)}</span> just now. Send a new code, or ask us for help below.
              </>
            ) : (
              <>
                We sent a 6-digit code to <span className="font-medium text-ink">{prettyPhone(phone)}</span>.
              </>
            )}
          </p>
          <input
            ref={codeRef}
            aria-label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(v);
              setError(null);
              if (v.length === 6) void verify(v);
            }}
            className={`${input} mt-7 text-center text-[28px] font-semibold tracking-[0.5em] tabular-nums`}
          />
          {error ? (
            <p role="alert" className="mt-3 text-[14px] text-brand-deep">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={busy || code.length < 6} className={`${primary} mt-6`}>
            {busy ? <Loader2 className="animate-spin" size={20} /> : 'Continue'}
          </button>
          <div className="mt-5 text-center text-[15px]">
            {wait > 0 ? (
              <span className="text-subtle">Send a new code in {wait}s</span>
            ) : (
              <button type="button" disabled={busy} onClick={() => void send(flow, phone)} className="font-medium text-ink underline underline-offset-2">
                Send a new code
              </button>
            )}
          </div>
          <SignInHelp
              offered={wait <= 0 || undelivered}
              phone={phone}
              flow={flow}
              name={name.trim()}
              email={email.trim()}
              onSignedIn={(user) => {
                track('otp_help_signed_in', { flow });
                if (flow === 'signup') track('signup_completed');
                enter(user);
              }}
            />
        </form>
      ) : null}
    </div>
  );
}
