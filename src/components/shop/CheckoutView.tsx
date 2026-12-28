'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Banknote, Check, ChevronRight, CreditCard, Loader2, MapPin, Smartphone, Tag, X } from 'lucide-react';
import { useCart, type CartLine } from './CartProvider';
import { useAccount } from './AccountProvider';
import { useAddresses } from './AddressProvider';
import { useShopSettings } from './ShopSettings';
import { ShopError, shopFetch } from '@/lib/shop/client';
import { smallOrderFee } from '@/lib/shop/fees';
import { money, round2 } from '@/lib/shop/format';
import { ghanaPhone } from '@/lib/shop/phone';
import { MOMO_WAIT_MS, pay, unconfirmed } from '@/lib/shop/paystack';
import { track } from '@/lib/shop/track';

type Method = 'momo' | 'card' | 'cash';
type Unavailable = 'ask' | 'dwom_choose' | 'remove';

interface Packaging {
  id: number;
  name: string;
  description: string | null;
  price: number;
  isDefault: boolean;
}

interface Coupon {
  couponCode: string;
  discount: number;
}

interface Recovery {
  status: 'created' | 'exists' | 'not_paid' | 'needs_refund' | 'pending';
  orderId?: number | null;
  canPayAgain?: boolean;
}

const METHODS: { id: Method; label: string; hint: string; icon: typeof Smartphone }[] = [
  { id: 'momo', label: 'MoMo', hint: 'Mobile money, approved on your phone', icon: Smartphone },
  { id: 'card', label: 'Card', hint: 'Visa or Mastercard', icon: CreditCard },
  { id: 'cash', label: 'Cash', hint: 'Pay your rider when your order arrives', icon: Banknote },
];

const UNAVAILABLE: { id: Unavailable; label: string; hint: string }[] = [
  { id: 'ask', label: 'Ask me first', hint: 'We’ll get in touch so you can choose' },
  { id: 'dwom_choose', label: 'Let DWOM choose', hint: 'A similar item at the same price or less' },
  { id: 'remove', label: 'Remove it', hint: 'Just take it off my order' },
];

/** The cart as the backend's checkout expects it: the same shape the app sends. */
function orderLines(lines: CartLine[]) {
  const items: { productId: number; quantity: number; notes?: string; selectedVariations?: { optionId: number }[]; customBundleId?: number }[] = [];
  const bundleItems: { bundleId: number; quantity: number; notes?: string }[] = [];
  for (const l of lines) {
    if (l.kind === 'bundle') bundleItems.push({ bundleId: l.bundleId!, quantity: l.quantity, notes: l.notes || undefined });
    else if (l.kind === 'custom')
      // A changed bundle goes as its items, each marked with the bundle so it's priced with the bundle's discount.
      for (const i of l.ingredients ?? []) items.push({ productId: i.productId, quantity: i.quantity * l.quantity, customBundleId: l.bundleId, notes: l.notes || undefined });
    else
      items.push({
        productId: l.productId,
        quantity: l.quantity,
        notes: l.notes || undefined,
        ...(l.optionIds.length ? { selectedVariations: l.optionIds.map((optionId) => ({ optionId })) } : {}),
      });
  }
  return { items, bundleItems };
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-[22px] border border-hairline/80 bg-white p-4 md:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function CheckoutView() {
  const router = useRouter();
  const cart = useCart();
  const { user, ready: accountReady } = useAccount();
  const { current, checks, loading: addressesLoading } = useAddresses();
  const settings = useShopSettings();

  const [method, setMethod] = useState<Method>('momo');
  const [unavailable, setUnavailable] = useState<Unavailable>('ask');
  const [riderNote, setRiderNote] = useState('');
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [packages, setPackages] = useState<Packaging[]>([]);
  const [packageId, setPackageId] = useState<number | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ title: string; body: string; toCart?: boolean } | null>(null);
  const [totalChanged, setTotalChanged] = useState<{ amount: number; go: () => void } | null>(null);
  // One key per visit: retrying the same cash order can't create a second one.
  const cashKey = useRef(`web-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  useEffect(() => {
    if (accountReady && !user) router.replace('/shop/signin?next=%2Fshop%2Fcheckout');
  }, [accountReady, user, router]);

  useEffect(() => {
    shopFetch<Packaging[]>('x/packaging')
      .then((list) => {
        const l = Array.isArray(list) ? list : [];
        setPackages(l);
        setPackageId((l.find((p) => p.isDefault) ?? l[0])?.id ?? null);
      })
      .catch(() => setPackages([]));
  }, []);

  const check = current ? checks[current.id] : undefined;
  const delivery = check?.deliverable && typeof check.deliveryFee === 'number' ? check.deliveryFee : null;
  const pack = packages.find((p) => p.id === packageId) ?? null;
  const packFee = pack?.price ?? 0;
  const items = cart.subtotal;
  const service = items > 0 ? settings.serviceFee : 0;
  const discount = coupon?.discount ?? 0;
  // Same order as the app and the server: the small-order fee is worked out after the code, packaging comes last.
  const smallFee = delivery !== null ? smallOrderFee(items + delivery + service - discount, settings.minimumOrder) : 0;
  const total = round2(Math.max(0, items + (delivery ?? 0) + service + smallFee - discount) + packFee);

  const recipientProblem = forSomeoneElse
    ? !recipientName.trim()
      ? 'Add the name of the person receiving it.'
      : !ghanaPhone(recipientPhone)
        ? 'Add their Ghana phone number, so the rider can call them.'
        : null
    : null;
  const blocker = settings.closed
    ? settings.closedMessage || 'We’re closed right now. Please check back soon.'
    : !current
      ? 'Choose where we should deliver.'
      : check && !check.deliverable
        ? 'We don’t deliver to this address yet. Choose another one.'
        : delivery === null
          ? 'Checking delivery to your address...'
          : null;

  const { lines } = cart;
  const payload = useMemo(() => orderLines(lines), [lines]);

  const applyCode = async () => {
    const c = code.trim();
    if (!c) return setCodeError('Enter a code.');
    setCodeBusy(true);
    setCodeError(null);
    try {
      const r = await shopFetch<Coupon>(`x/coupons/validate/${encodeURIComponent(c)}`, { method: 'POST', body: { orderTotal: round2(items + (delivery ?? 0) + service) } });
      setCoupon({ couponCode: r.couponCode || c, discount: Number(r.discount) || 0 });
      setCode('');
      setCodeOpen(false);
    } catch (e) {
      setCodeError((e as Error).message || 'That code didn’t work.');
    } finally {
      setCodeBusy(false);
    }
  };

  const fail = (e: unknown, fallback: string) => {
    const err = e instanceof ShopError ? e : null;
    track('checkout_failed', { reason: String((e as Error)?.message || fallback).slice(0, 120), paymentMethod: method });
    if (err?.data?.code === 'OPTION_UNAVAILABLE') {
      setError({ title: 'An item in your cart changed', body: err.message, toCart: true });
    } else if (err && (err.status === 504 || /longer than usual/i.test(err.message))) {
      setError({ title: 'This is taking longer than usual', body: 'Please try again. You won’t be charged twice or get the same order twice.' });
    } else {
      setError({ title: fallback, body: (e as Error).message || 'Please try again.' });
    }
  };

  const done = (orderId: number | null | undefined) => {
    cart.clear();
    router.replace(orderId ? `/shop/orders/${orderId}?placed=1` : '/shop');
  };

  /** Settles an earlier card or MoMo payment first: true when it decided what happens. */
  const earlierPaymentBlocks = async (): Promise<boolean> => {
    const earlier = user ? unconfirmed.load(user.id) : null;
    if (!earlier) return false;
    setBusy('Checking your last payment...');
    const r = await shopFetch<Recovery>('x/orders/recover-payment', { method: 'POST', body: { reference: earlier.reference } }).catch(() => null);
    if (r?.status === 'created' || r?.status === 'exists') {
      unconfirmed.clear(earlier.reference);
      done(r.orderId);
      return true;
    }
    if (r?.status === 'needs_refund') {
      unconfirmed.clear(earlier.reference);
      setError({ title: 'Your last payment needs a refund', body: 'It went through but the order couldn’t be made. Our team has been told and will refund you. You can order again now.' });
      return true;
    }
    const waited = Date.now() - earlier.savedAt;
    if (r?.status === 'not_paid' && (r.canPayAgain || waited > MOMO_WAIT_MS)) {
      unconfirmed.clear(earlier.reference);
      return false;
    }
    if (r?.status === 'not_paid' && earlier.method === 'momo') {
      const mins = Math.max(1, Math.ceil((MOMO_WAIT_MS - waited) / 60000));
      setError({ title: 'Your MoMo payment is still open', body: `Check your phone: approve the prompt to finish that order, or decline it. To avoid paying twice, you can pay another way in about ${mins} minute${mins === 1 ? '' : 's'}.` });
      return true;
    }
    setError({ title: 'We’re checking your last payment', body: 'Please don’t pay again yet. If it went through, your order will appear shortly. Otherwise you can try again in a few minutes.' });
    return true;
  };

  const placeCash = async () => {
    setBusy('Placing your order...');
    const r = await shopFetch<{ order?: { id: number } }>('x/carts/checkout', {
      method: 'POST',
      body: {
        deliveryAddressId: current!.id,
        couponCode: coupon?.couponCode,
        riderNotes: riderNote.trim() || undefined,
        recipientName: forSomeoneElse ? recipientName.trim() : undefined,
        recipientPhone: forSomeoneElse ? ghanaPhone(recipientPhone) ?? undefined : undefined,
        paymentMethod: 'cash',
        items: payload.items,
        bundleItems: payload.bundleItems,
        subscriptions: [],
        idempotencyKey: cashKey.current,
        packagingOptionId: packageId ?? undefined,
        unavailablePreference: unavailable,
      },
    });
    done(r.order?.id);
  };

  const confirmPaid = async (reference: string) => {
    setBusy('Confirming your payment...');
    try {
      const r = await shopFetch<{ order?: { id: number } }>('x/orders/confirm-payment', {
        method: 'POST',
        body: {
          deliveryAddressId: current!.id,
          items: payload.items,
          bundleItems: payload.bundleItems.length ? payload.bundleItems : undefined,
          paymentReference: reference,
          riderNotes: riderNote.trim() || undefined,
          recipientName: forSomeoneElse ? recipientName.trim() : undefined,
          recipientPhone: forSomeoneElse ? ghanaPhone(recipientPhone) ?? undefined : undefined,
          paymentMethod: method,
        },
      });
      unconfirmed.clear(reference);
      done(r.order?.id);
    } catch {
      // Paid, but the order didn't come back. Never pay again: ask the server, which also finishes it on its own.
      const r = await shopFetch<Recovery>('x/orders/recover-payment', { method: 'POST', body: { reference } }).catch(() => null);
      if (r?.status === 'created' || r?.status === 'exists') {
        unconfirmed.clear(reference);
        return done(r.orderId);
      }
      setBusy(null);
      setError({ title: 'Payment received', body: 'Your payment went through and we’re finishing your order. It will appear in your orders in a few minutes. You won’t be charged again.' });
    }
  };

  const placeOnline = async () => {
    setBusy('Getting your payment ready...');
    const email = user?.email || `${(user?.phone ?? '').replace(/\D/g, '') || `user-${user?.id}`}@dwom.app`;
    const init = await shopFetch<{ amount: number; reference: string }>('x/orders/initialize-payment', {
      method: 'POST',
      body: {
        items: payload.items,
        bundleItems: payload.bundleItems,
        email,
        deliveryAddressId: current!.id,
        couponCode: coupon?.couponCode,
        riderNotes: riderNote.trim() || undefined,
        recipientName: forSomeoneElse ? recipientName.trim() : undefined,
        recipientPhone: forSomeoneElse ? ghanaPhone(recipientPhone) ?? undefined : undefined,
        paymentMethod: method,
        subscriptions: [],
        packagingOptionId: packageId ?? undefined,
        unavailablePreference: unavailable,
      },
    });
    const openPaystack = async () => {
      unconfirmed.save({ reference: init.reference, userId: user!.id, method: method as 'card' | 'momo' });
      setBusy('Waiting for Paystack...');
      const res = await pay({ email, amount: Number(init.amount), reference: init.reference, method: method as 'card' | 'momo' });
      if (res.result === 'paid') return confirmPaid(res.reference);
      // Closing Paystack doesn't always mean they didn't pay (MoMo can go through after): ask the server.
      setBusy('Checking your payment...');
      const r = await shopFetch<Recovery>('x/orders/recover-payment', { method: 'POST', body: { reference: init.reference } }).catch(() => null);
      if (r?.status === 'created' || r?.status === 'exists') {
        unconfirmed.clear(init.reference);
        return done(r.orderId);
      }
      if (r?.status === 'not_paid' && r.canPayAgain) unconfirmed.clear(init.reference);
      setBusy(null);
      if (r?.status !== 'not_paid') setError({ title: 'We’re checking your payment', body: 'Please don’t pay again yet. If it went through, your order will appear shortly.' });
    };
    // The server prices the order. If that differs from what's shown (a fee changed a moment ago), they agree first.
    if (Math.abs(Number(init.amount) - total) > 0.01) {
      setBusy(null);
      setTotalChanged({ amount: Number(init.amount), go: () => void openPaystack().catch((e) => (setBusy(null), fail(e, 'Payment couldn’t start'))) });
      return;
    }
    await openPaystack();
  };

  const place = async () => {
    if (busy || blocker || recipientProblem) return;
    setError(null);
    track('checkout_started', { itemCount: cart.count, subtotal: cart.subtotal, paymentMethod: method });
    try {
      if (await earlierPaymentBlocks()) {
        setBusy(null);
        return;
      }
      if (method === 'cash') await placeCash();
      else await placeOnline();
    } catch (e) {
      setBusy(null);
      fail(e, method === 'cash' ? 'Your order couldn’t be placed' : 'Payment couldn’t start');
    }
  };

  if (!accountReady || !user || !cart.ready || (addressesLoading && !current)) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-subtle">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (cart.count === 0 && !busy) {
    return (
      <div className="mx-auto max-w-[420px] py-16 text-center">
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-ink">Your cart is empty</h1>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
          Start shopping
        </Link>
      </div>
    );
  }

  const field = 'h-12 w-full rounded-2xl border border-hairline bg-white px-4 text-[16px] focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
  const radio = (on: boolean) => `grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${on ? 'border-ink bg-ink text-white' : 'border-[#c9c7c1]'}`;
  const cta = method === 'cash' ? `Place order · ${money(total)}` : `Pay ${money(total)}`;

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px] md:items-start md:gap-10">
      <div className="space-y-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink md:text-[36px]">Checkout</h1>

        {error ? (
          <div role="alert" className="flex items-start gap-3 rounded-2xl bg-[#fcf1ef] p-4">
            <AlertCircle size={20} className="mt-0.5 shrink-0 text-brand-deep" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink">{error.title}</p>
              <p className="mt-0.5 text-[14px] text-[#48484c]">{error.body}</p>
              {error.toCart ? (
                <Link href="/shop/cart" className="mt-2 inline-flex h-9 items-center text-[14px] font-semibold text-ink underline">
                  Go to your cart
                </Link>
              ) : null}
            </div>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="-m-1 grid h-8 w-8 place-items-center rounded-full hover:bg-black/5">
              <X size={16} />
            </button>
          </div>
        ) : null}

        <Card
          title="Deliver to"
          action={
            <button type="button" onClick={() => window.dispatchEvent(new Event('dwom:choose-address'))} className="flex h-9 items-center gap-0.5 text-[14px] font-medium text-ink">
              {current ? 'Change' : 'Add'} <ChevronRight size={16} />
            </button>
          }
        >
          {current ? (
            <div className="flex items-start gap-3">
              <MapPin size={19} className="mt-0.5 shrink-0 text-brand-deep" />
              <div className="min-w-0">
                <p className="text-[15px] font-medium text-ink">{current.label || 'Address'}</p>
                <p className="text-[14px] text-subtle">{current.addressText}</p>
                {check ? (
                  check.deliverable ? (
                    <p className="mt-1 text-[13px] text-[#2f7a3e]">We deliver here{check.zone?.name ? `, ${check.zone.name}` : ''}</p>
                  ) : (
                    <p className="mt-1 text-[13px] font-medium text-brand-deep">We don&rsquo;t deliver here yet</p>
                  )
                ) : null}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => window.dispatchEvent(new Event('dwom:choose-address'))} className="h-12 w-full rounded-full bg-ink text-[15px] font-semibold text-white">
              Add a delivery address
            </button>
          )}
          <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={forSomeoneElse} onChange={(e) => setForSomeoneElse(e.target.checked)} className="h-5 w-5 accent-ink" />
            <span className="text-[15px] text-ink">Someone else is receiving it</span>
          </label>
          {forSomeoneElse ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <input aria-label="Their name" autoComplete="off" placeholder="Their name" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} className={field} />
              <input aria-label="Their phone number" type="tel" inputMode="tel" autoComplete="off" placeholder="Their phone, 024 412 3456" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} className={field} />
            </div>
          ) : null}
          <label htmlFor="rider-note" className="mt-4 block text-[14px] font-medium text-ink">
            Note for the rider <span className="font-normal text-subtle">(optional)</span>
          </label>
          <textarea id="rider-note" rows={2} maxLength={300} placeholder="e.g. Call when you get to the gate" value={riderNote} onChange={(e) => setRiderNote(e.target.value)} className={`${field} mt-2 h-auto py-3`} />
        </Card>

        <Card title="If something is unavailable">
          <div className="space-y-1">
            {UNAVAILABLE.map((u) => (
              <button key={u.id} type="button" aria-pressed={unavailable === u.id} onClick={() => setUnavailable(u.id)} className="flex w-full items-start gap-3 rounded-2xl py-2 text-left">
                <span className={radio(unavailable === u.id)}>{unavailable === u.id ? <Check size={14} strokeWidth={3} /> : null}</span>
                <span>
                  <span className="block text-[15px] text-ink">{u.label}</span>
                  <span className="block text-[13px] text-subtle">{u.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </Card>

        {packages.length > 1 ? (
          <Card title="Packaging">
            <div className="space-y-1">
              {packages.map((p) => (
                <button key={p.id} type="button" aria-pressed={packageId === p.id} onClick={() => setPackageId(p.id)} className="flex w-full items-start gap-3 rounded-2xl py-2 text-left">
                  <span className={radio(packageId === p.id)}>{packageId === p.id ? <Check size={14} strokeWidth={3} /> : null}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-ink">{p.name}</span>
                    {p.description ? <span className="block text-[13px] text-subtle">{p.description}</span> : null}
                  </span>
                  <span className="text-[14px] tabular-nums text-ink">{p.price > 0 ? `+ ${money(p.price)}` : 'Free'}</span>
                </button>
              ))}
            </div>
          </Card>
        ) : null}

        <Card title="Payment">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How you’ll pay">
            {METHODS.map((m) => {
              const on = method === m.id;
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMethod(m.id)}
                  className={`flex h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border text-[15px] font-medium transition ${on ? 'border-ink bg-ink text-white' : 'border-hairline bg-white text-ink'}`}
                >
                  <Icon size={20} />
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[13px] text-subtle">
            {METHODS.find((m) => m.id === method)?.hint}
            {method !== 'cash' ? '. Paid securely through Paystack.' : '.'}
          </p>
        </Card>
      </div>

      <aside className="rounded-[24px] bg-[#f7f6f3] p-5 md:sticky md:top-28">
        <h2 className="text-[18px] font-semibold text-ink">Summary</h2>
        <dl className="mt-4 space-y-2.5 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">
              Items ({cart.count})
            </dt>
            <dd className="tabular-nums">{money(items)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">Delivery</dt>
            <dd className="tabular-nums">{delivery !== null ? money(delivery) : <span className="text-subtle">-</span>}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-subtle">Service fee</dt>
            <dd className="tabular-nums">{money(service)}</dd>
          </div>
          {smallFee > 0 ? (
            <div className="flex justify-between gap-4">
              <dt className="text-subtle">Small-order fee</dt>
              <dd className="tabular-nums">{money(smallFee)}</dd>
            </div>
          ) : null}
          {packFee > 0 ? (
            <div className="flex justify-between gap-4">
              <dt className="text-subtle">{pack?.name}</dt>
              <dd className="tabular-nums">{money(packFee)}</dd>
            </div>
          ) : null}
          {coupon ? (
            <div className="flex justify-between gap-4 text-[#2f7a3e]">
              <dt className="flex items-center gap-1.5">
                <Tag size={14} /> {coupon.couponCode}
                <button type="button" onClick={() => setCoupon(null)} aria-label="Remove code" className="grid h-6 w-6 place-items-center rounded-full text-subtle hover:bg-black/5">
                  <X size={13} />
                </button>
              </dt>
              <dd className="tabular-nums">- {money(discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4 border-t border-hairline pt-3 text-[17px] font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(total)}</dd>
          </div>
        </dl>

        {!coupon ? (
          codeOpen ? (
            <div className="mt-4">
              <div className="flex gap-2">
                <input
                  autoFocus
                  aria-label="Promo code"
                  placeholder="Promo code"
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setCodeError(null);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && void applyCode()}
                  className="h-11 min-w-0 flex-1 rounded-full border border-hairline bg-white px-4 text-[16px] focus:border-ink focus:outline-none"
                />
                <button type="button" onClick={() => void applyCode()} disabled={codeBusy} className="h-11 shrink-0 rounded-full bg-ink px-4 text-[15px] font-semibold text-white">
                  {codeBusy ? <Loader2 size={18} className="animate-spin" /> : 'Apply'}
                </button>
              </div>
              {codeError ? <p className="mt-2 text-[13px] text-brand-deep">{codeError}</p> : null}
            </div>
          ) : (
            <button type="button" onClick={() => setCodeOpen(true)} className="mt-4 flex h-9 items-center gap-1.5 text-[14px] font-medium text-ink underline-offset-2 hover:underline">
              <Tag size={15} /> Have a promo code?
            </button>
          )
        ) : null}

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline/70 bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
          {blocker || recipientProblem ? <p className="mx-auto mb-2 max-w-md text-center text-[13px] text-brand-deep md:text-left">{blocker || recipientProblem}</p> : null}
          <button
            type="button"
            onClick={() => void place()}
            disabled={!!busy || !!blocker || !!recipientProblem}
            className="mx-auto flex h-14 w-full max-w-md items-center justify-center gap-2 rounded-full bg-ink text-[17px] font-semibold text-white transition active:scale-[.98] disabled:bg-[#d9d7d2] disabled:text-[#8a8a8e]"
          >
            {busy ? (
              <>
                <Loader2 size={20} className="animate-spin" /> {busy}
              </>
            ) : (
              cta
            )}
          </button>
        </div>
      </aside>

      {totalChanged ? (
        <div role="dialog" aria-modal="true" aria-labelledby="changed-title" className="fixed inset-0 z-50 grid place-items-end bg-black/40 md:place-items-center">
          <div className="w-full rounded-t-[28px] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] md:max-w-[420px] md:rounded-[28px]">
            <h2 id="changed-title" className="text-[20px] font-semibold text-ink">
              Your total is now {money(totalChanged.amount)}
            </h2>
            <p className="mt-2 text-[15px] text-subtle">A price or fee changed a moment ago. Continue with the new total?</p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setTotalChanged(null)} className="h-12 flex-1 rounded-full bg-[#f3f2ef] text-[15px] font-semibold text-ink">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const go = totalChanged.go;
                  setTotalChanged(null);
                  go();
                }}
                className="h-12 flex-1 rounded-full bg-ink text-[15px] font-semibold text-white"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
