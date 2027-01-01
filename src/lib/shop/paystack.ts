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
      s.remove();
      reject(new Error('The payment page didn’t load. Check your connection and try again.'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export const PAYSTACK_KEY = process.env.NEXT_PUBLIC_PAYSTACK_KEY || '';

/**
 * Opens Paystack. Resolves 'paid' (with the reference), 'closed', or 'error'
 * when Paystack had a problem after opening. Throws only if it never opened,
 * so nothing can have been charged.
 */
export async function pay(opts: { email: string; amount: number; reference: string; method: 'card' | 'momo' }): Promise<{ result: 'paid'; reference: string } | { result: 'closed' | 'error' }> {
  if (!PAYSTACK_KEY) throw new Error('Card and MoMo payments aren’t available right now. Choose cash, or try again later.');
  await load();
  return new Promise((resolve) => {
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
      onError: () => resolve({ result: 'error' }),
    });
  });
}

/* A card or MoMo payment started here whose order might not exist yet
   (tab closed, connection lost, Paystack closed early). Saved before
   Paystack opens, cleared once the order exists or Paystack says it can't
   go through. They can pay again at once after cancelling: the server links
   the two, keeps one order and refunds the other. The same rules as the app. */
const KEY = 'dwom_web_unconfirmed_payment_v1';

export interface Unconfirmed {
  reference: string;
  userId: number;
  method: 'card' | 'momo';
  savedAt: number;
  /** Paystack said it was paid, so a new payment must not start until it's settled. */
  paid?: boolean;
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
  markPaid(userId: number, reference: string) {
    const p = this.load(userId);
    try {
      if (p?.reference === reference) localStorage.setItem(KEY, JSON.stringify({ ...p, paid: true }));
    } catch {
      // nothing to mark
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
