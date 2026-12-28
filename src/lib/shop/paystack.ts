'use client';

// Paystack's own payment window, loaded only when someone pays.
// The public key is safe in the browser (it can only start payments).

interface PaystackTransaction {
  reference?: string;
  trxref?: string;
}

interface PaystackPopInstance {
  newTransaction(opts: {
    key: string;
    email: string;
    amount: number;
    currency: string;
    reference: string;
    channels?: string[];
    onSuccess: (t: PaystackTransaction) => void;
    onCancel: () => void;
    onError?: (e: { message?: string }) => void;
  }): void;
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopInstance;
  }
}

const SCRIPT = 'https://js.paystack.co/v2/inline.js';
let loading: Promise<void> | null = null;

function load(): Promise<void> {
  if (typeof window !== 'undefined' && window.PaystackPop) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error('Paystack didn’t load. Check your connection and try again.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export const PAYSTACK_KEY = process.env.NEXT_PUBLIC_PAYSTACK_KEY || '';

/** Opens Paystack. Resolves 'paid' (with the reference) or 'closed'. */
export async function pay(opts: { email: string; amount: number; reference: string; method: 'card' | 'momo' }): Promise<{ result: 'paid'; reference: string } | { result: 'closed' }> {
  if (!PAYSTACK_KEY) throw new Error('Card and MoMo payments aren’t available right now. Choose cash, or try again later.');
  await load();
  return new Promise((resolve, reject) => {
    const popup = new window.PaystackPop!();
    popup.newTransaction({
      key: PAYSTACK_KEY,
      email: opts.email,
      amount: Math.round(opts.amount * 100), // pesewas
      currency: 'GHS',
      reference: opts.reference,
      channels: opts.method === 'momo' ? ['mobile_money'] : ['card'],
      onSuccess: (t) => resolve({ result: 'paid', reference: t.reference || t.trxref || opts.reference }),
      onCancel: () => resolve({ result: 'closed' }),
      onError: (e) => reject(new Error(e?.message || 'Paystack couldn’t start the payment. Please try again.')),
    });
  });
}

/* A card or MoMo payment started here whose order might not exist yet
   (tab closed, connection lost, Paystack closed early). Saved before
   Paystack opens, cleared once the order exists or Paystack says it can't
   go through. Before a new payment, it's settled first, so nobody pays twice.
   The same rules as the app. */
const KEY = 'dwom_web_unconfirmed_payment_v1';
/** A MoMo prompt can still be approved on the phone for a few minutes after closing Paystack. */
export const MOMO_WAIT_MS = 3 * 60 * 1000;

export interface Unconfirmed {
  reference: string;
  userId: number;
  method: 'card' | 'momo';
  savedAt: number;
}

export const unconfirmed = {
  save(p: Omit<Unconfirmed, 'savedAt'>) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...p, savedAt: Date.now() }));
    } catch {
      // Storage off: the server still finishes a paid order on its own.
    }
  },
  load(userId: number): Unconfirmed | null {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || 'null') as Unconfirmed | null;
      if (!p?.reference || p.userId !== userId || Date.now() - p.savedAt > 6 * 60 * 60 * 1000) return null;
      return p;
    } catch {
      return null;
    }
  },
  clear(reference?: string) {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || 'null') as Unconfirmed | null;
      if (!reference || p?.reference === reference) localStorage.removeItem(KEY);
    } catch {
      // nothing to clear
    }
  },
};
