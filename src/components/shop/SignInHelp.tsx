'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, PhoneCall } from 'lucide-react';
import type { ShopUser } from './AccountProvider';
import { shopFetch } from '@/lib/shop/client';
import { prettyPhone } from '@/lib/shop/phone';
import { track } from '@/lib/shop/track';

const CHECK_EVERY = 4000;

interface Help {
  requestId: number;
  helpCode: string;
  deviceKey: string;
}

// "Still no code? Ask us for help", the same as in the app: the team calls,
// the customer reads out the help code shown here, and this page signs in.
export default function SignInHelp({
  offered,
  phone,
  flow,
  name,
  email,
  onSignedIn,
}: {
  /** Whether to offer help yet. A request already open stays on screen either way. */
  offered: boolean;
  phone: string;
  flow: 'login' | 'signup';
  name?: string;
  email?: string;
  onSignedIn: (user: ShopUser) => void;
}) {
  const [help, setHelp] = useState<Help | null>(null);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const signedIn = useRef(onSignedIn);
  useEffect(() => {
    signedIn.current = onSignedIn;
  }, [onSignedIn]);

  useEffect(() => {
    if (!help) return;
    let stopped = false;
    let busy = false;
    const check = async () => {
      if (stopped || busy || document.hidden) return;
      busy = true;
      try {
        const r = await shopFetch<{ status?: string; message?: string; user?: ShopUser }>('auth/help', {
          method: 'POST',
          body: { action: 'status', requestId: help.requestId, deviceKey: help.deviceKey },
        });
        if (stopped) return;
        if (r.status === 'signed_in' && r.user) {
          stopped = true;
          signedIn.current(r.user);
        } else if (r.status && r.status !== 'open' && r.status !== 'verified') {
          stopped = true;
          setHelp(null);
          setNotice(r.message || 'That help request has ended. Ask again if your code still hasn’t arrived.');
        }
      } catch {
        // A missed check: the next one tries again.
      } finally {
        busy = false;
      }
    };
    const id = setInterval(() => void check(), CHECK_EVERY);
    const back = () => void check(); // straight away when they return from the call
    document.addEventListener('visibilitychange', back);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', back);
    };
  }, [help]);

  const ask = async () => {
    setAsking(true);
    setNotice(null);
    try {
      setHelp(await shopFetch<Help>('auth/help', { method: 'POST', body: { action: 'ask', phone, flow, name, email } }));
      track('otp_help_asked', { flow });
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setAsking(false);
    }
  };

  const cancel = () => {
    if (help) void shopFetch('auth/help', { method: 'POST', body: { action: 'cancel', requestId: help.requestId, deviceKey: help.deviceKey } }).catch(() => {});
    setHelp(null);
  };

  if (help) {
    return (
      <div role="status" className="mt-6 rounded-2xl bg-mist p-5 text-center">
        <p className="flex items-center justify-center gap-2 text-[17px] font-semibold text-ink">
          <PhoneCall size={18} aria-hidden /> We&rsquo;ll call you shortly
        </p>
        <p className="mt-1 text-[15px] text-[#48484c]">Our team will call {prettyPhone(phone)}. When they ask, read them this help code:</p>
        <p aria-label={`Help code ${help.helpCode.split('').join(' ')}`} className="mt-3 text-[34px] font-semibold tracking-[0.3em] tabular-nums text-ink">
          {help.helpCode}
        </p>
        <p className="mt-2 text-[14px] text-[#48484c]">Keep this page open. You&rsquo;ll be signed in once they confirm.</p>
        <p className="mt-1 text-[14px] text-[#48484c]">We&rsquo;ll never ask for the 6-digit code from your texts.</p>
        <button type="button" onClick={cancel} className="mt-2 h-11 px-3 text-[15px] font-medium text-ink underline underline-offset-2">
          Cancel request
        </button>
      </div>
    );
  }

  if (!offered) return null;

  return (
    <div className="mt-2 text-center text-[15px]">
      <button type="button" disabled={asking} onClick={() => void ask()} className="inline-flex h-11 items-center gap-2 text-subtle">
        {asking ? <Loader2 className="animate-spin" size={16} /> : null}
        <span>
          Still no code? <span className="font-medium text-ink underline underline-offset-2">Ask us for help</span>
        </span>
      </button>
      {notice ? (
        <p role="alert" className="text-[14px] text-brand-deep">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
