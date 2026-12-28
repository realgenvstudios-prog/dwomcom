'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Bike, CheckCircle2, Loader2, MapPin, Phone, RotateCcw, XCircle } from 'lucide-react';
import { useCart } from './CartProvider';
import { useAccount } from './AccountProvider';
import { ShopError, shopFetch } from '@/lib/shop/client';
import { money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { isActive, paymentLabel, STEPS, statusLabel, type ShopOrder } from '@/lib/shop/orders';
import { prettyPhone } from '@/lib/shop/phone';
import { BUSINESS } from '@/lib/shop/business';

const POLL_MS = 10_000;

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

/**
 * Puts an order's items back in the cart; the cart then checks today's
 * prices and stock. Reads the full order first: the orders list leaves out
 * the chosen options.
 */
export function useReorder() {
  const cart = useCart();
  const router = useRouter();
  return useCallback(
    async (summary: ShopOrder) => {
      const o = await shopFetch<{ order: ShopOrder }>(`orders/${summary.id}`)
        .then((r) => r.order)
        .catch(() => summary);
      for (const i of o.items.filter((x) => x.productId > 0)) cart.add({ kind: 'product', productId: i.productId, optionIds: i.optionIds, name: i.name, image: i.image, unit: '', optionsLabel: i.optionsLabel, unitPrice: i.unitPrice }, i.quantity);
      for (const b of o.bundles.filter((x) => x.bundleId > 0)) cart.add({ kind: 'bundle', bundleId: b.bundleId, productId: 0, optionIds: [], name: b.name, image: b.image, unit: 'Bundle', optionsLabel: null, unitPrice: b.quantity ? b.total / b.quantity : b.total }, b.quantity);
      router.push('/shop/cart');
    },
    [cart, router],
  );
}

export default function OrderView({ id, placed }: { id: string; placed: boolean }) {
  const { user, ready } = useAccount();
  const router = useRouter();
  const reorder = useReorder();
  const [order, setOrder] = useState<ShopOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const failures = useRef(0);

  const load = useCallback(async () => {
    try {
      const r = await shopFetch<{ order: ShopOrder }>(`orders/${id}`);
      setOrder(r.order);
      setError(null);
      failures.current = 0;
    } catch (e) {
      // A blip while polling shouldn't blank the page: only say so once it's real.
      failures.current++;
      if (!order || failures.current > 2 || (e instanceof ShopError && e.status === 404)) setError((e as Error).message);
    }
  }, [id, order]);

  useEffect(() => {
    if (ready && !user) router.replace(`/shop/signin?next=${encodeURIComponent(`/shop/orders/${id}`)}`);
  }, [ready, user, router, id]);

  useEffect(() => {
    if (ready && user) void load();
    // load once per sign-in; polling below keeps it fresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user]);

  // Live: check every 10 seconds while it's on its way, and right away when the tab comes back.
  const active = order ? isActive(order) : false;
  useEffect(() => {
    if (!active) return;
    const tick = () => document.visibilityState === 'visible' && void load();
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active, load]);

  const cancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      const r = await shopFetch<{ order: ShopOrder | null }>(`orders/${id}/cancel`, { method: 'POST' });
      if (r.order) setOrder(r.order);
      else await load();
      setConfirmCancel(false);
    } catch (e) {
      setCancelError((e as Error).message);
      void load();
    } finally {
      setCancelling(false);
    }
  };

  if (error && !order) {
    return (
      <div className="mx-auto max-w-[460px] py-16 text-center">
        <AlertCircle className="mx-auto text-brand-deep" size={34} />
        <h1 className="mt-4 text-[24px] font-semibold text-ink">We couldn&rsquo;t load this order</h1>
        <p className="mt-2 text-[16px] text-subtle">{error}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={() => void load()} className="h-12 rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
            Try again
          </button>
          <Link href="/shop/orders" className="flex h-12 items-center rounded-full bg-[#f3f2ef] px-6 text-[16px] font-semibold text-ink">
            Your orders
          </Link>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-subtle">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  const cancelled = order.status === 'cancelled';
  const delivered = order.status === 'delivered';
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.id === order.status));
  const reached = (stepId: string) => order.history.find((h) => h.status === stepId)?.at ?? (stepId === 'placed' ? order.createdAt : null);
  const paidOnline = order.paymentMethod !== 'cash' && (order.paymentStatus === 'paid' || order.paymentStatus === 'completed');

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px] md:items-start md:gap-10">
      <div className="space-y-4">
        {placed && !cancelled ? (
          <div className="flex items-start gap-3 rounded-2xl bg-[#e8f3e6] p-4">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-[#2f7a3e]" />
            <div>
              <p className="text-[16px] font-semibold text-ink">Thank you, your order is placed</p>
              <p className="text-[14px] text-[#48484c]">This page updates by itself as your order moves along. You can also follow it in the DWOM app.</p>
            </div>
          </div>
        ) : null}

        <div>
          <p className="text-[14px] text-subtle">
            Order #{order.id} · {when(order.createdAt)}
          </p>
          <h1 className={`mt-1 text-[30px] font-semibold tracking-[-0.03em] md:text-[38px] ${cancelled ? 'text-brand-deep' : 'text-ink'}`}>{statusLabel(order.status)}</h1>
          {!cancelled ? <p className="mt-1 text-[16px] text-subtle">{STEPS[stepIndex]?.body}</p> : null}
          {cancelled ? (
            <p className="mt-1 text-[16px] text-subtle">This order was cancelled and won&rsquo;t be delivered.{paidOnline ? (
                <>
                  {' '}You paid online: call support on{' '}
                  <a href={`tel:${BUSINESS.phone.tel}`} className="font-medium text-ink underline underline-offset-2">{BUSINESS.phone.display}</a> for your refund.
                </>
              ) : null}</p>
          ) : null}
        </div>

        {!cancelled ? (
          <section className="rounded-[22px] border border-hairline/80 bg-white p-4 md:p-5" aria-label="Progress">
            <ol className="relative">
              {STEPS.map((s, i) => {
                const done = i < stepIndex || delivered;
                const now = i === stepIndex && !delivered;
                const at = reached(s.id);
                return (
                  <li key={s.id} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < STEPS.length - 1 ? <span aria-hidden className={`absolute left-[11px] top-6 h-[calc(100%-12px)] w-0.5 ${i < stepIndex || delivered ? 'bg-ink' : 'bg-hairline'}`} /> : null}
                    <span
                      className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-ink bg-ink text-white' : now ? 'border-brand bg-white' : 'border-hairline bg-white'}`}
                      aria-hidden
                    >
                      {done ? <CheckCircle2 size={14} /> : now ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-brand" /> : null}
                    </span>
                    <div className="min-w-0 -mt-0.5">
                      <p className={`text-[15px] ${now ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-subtle'}`}>
                        {s.title}
                        {now ? <span className="sr-only"> (now)</span> : null}
                      </p>
                      {(done || now) && at ? <p className="text-[13px] text-subtle">{when(at)}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ) : null}

        {order.rider && !cancelled && !delivered ? (
          <section className="flex items-center gap-3 rounded-[22px] border border-hairline/80 bg-white p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fcf1ef] text-brand-deep">
              <Bike size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-ink">{order.rider.name}</p>
              <p className="text-[13px] text-subtle">Your rider{order.rider.vehicle ? ` · ${order.rider.vehicle}` : ''}</p>
            </div>
            {order.rider.phone ? (
              <a href={`tel:${order.rider.phone}`} className="flex h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[15px] font-semibold text-white" aria-label={`Call ${order.rider.name}, ${prettyPhone(order.rider.phone)}`}>
                <Phone size={16} /> Call
              </a>
            ) : null}
          </section>
        ) : null}

        <section className="rounded-[22px] border border-hairline/80 bg-white p-4 md:p-5">
          <h2 className="text-[16px] font-semibold text-ink">Delivery</h2>
          {order.address ? (
            <p className="mt-2 flex items-start gap-2 text-[15px] text-ink">
              <MapPin size={17} className="mt-0.5 shrink-0 text-brand-deep" />
              <span>
                {order.address.label ? <span className="font-medium">{order.address.label}: </span> : null}
                {order.address.text}
              </span>
            </p>
          ) : null}
          {/* The backend saves the customer's own name here too: only show someone else. */}
          {order.recipientName && order.recipientName.trim().toLowerCase() !== (user?.name ?? '').trim().toLowerCase() ? (
            <p className="mt-1.5 text-[14px] text-subtle">
              For {order.recipientName}
              {order.recipientPhone ? `, ${prettyPhone(order.recipientPhone)}` : ''}
            </p>
          ) : null}
          {order.riderNotes ? <p className="mt-1.5 text-[14px] text-subtle">Note for the rider: {order.riderNotes}</p> : null}
        </section>

        <section className="rounded-[22px] border border-hairline/80 bg-white p-4 md:p-5">
          <h2 className="text-[16px] font-semibold text-ink">Items</h2>
          <ul className="mt-2 divide-y divide-hairline/70">
            {[...order.items.map((i) => ({ key: `p${i.productId}-${i.optionIds.join('.')}`, name: i.name, image: i.image, quantity: i.quantity, total: i.total, sub: [i.optionsLabel, i.notes ? `Note: ${i.notes}` : null].filter(Boolean).join(' · ') })), ...order.bundles.map((b) => ({ key: `b${b.bundleId}`, name: b.name, image: b.image, quantity: b.quantity, total: b.total, sub: 'Bundle' }))].map((x) => {
              const pic = sized(x.image, 120);
              return (
                <li key={x.key} className="flex items-center gap-3 py-2.5">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f5f4f1]">
                    {pic ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pic} alt="" width={48} height={48} loading="lazy" className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-ink">
                      {x.quantity} × {x.name}
                    </span>
                    {x.sub ? <span className="block truncate text-[13px] text-subtle">{x.sub}</span> : null}
                  </span>
                  <span className="shrink-0 text-[15px] tabular-nums text-ink">{money(x.total)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <aside className="space-y-4 md:sticky md:top-28">
        <section className="rounded-[24px] bg-[#f7f6f3] p-5">
          <h2 className="text-[18px] font-semibold text-ink">Payment</h2>
          <dl className="mt-4 space-y-2.5 text-[15px]">
            {(
              [
                ['Items', order.subtotal],
                ['Delivery', order.deliveryFee],
                ['Service fee', order.serviceFee],
                ...(order.smallOrderFee > 0 ? [['Small-order fee', order.smallOrderFee]] : []),
                ...(order.packagingFee > 0 ? [[order.packagingName || 'Packaging', order.packagingFee]] : []),
              ] as [string, number][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-subtle">{k}</dt>
                <dd className="tabular-nums">{money(v)}</dd>
              </div>
            ))}
            {order.couponDiscount > 0 ? (
              <div className="flex justify-between gap-4 text-[#2f7a3e]">
                <dt>Discount</dt>
                <dd className="tabular-nums">- {money(order.couponDiscount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 border-t border-hairline pt-3 text-[17px] font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{money(order.total)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[14px] text-subtle">{paymentLabel(order.paymentMethod, order.paymentStatus)}</p>
          {order.balanceAtDoor > 0 ? <p className="mt-1 text-[14px] font-medium text-ink">{money(order.balanceAtDoor)} to pay the rider for items added later</p> : null}
        </section>

        <div className="space-y-2">
          <button type="button" onClick={() => void reorder(order)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-[16px] font-semibold text-white">
            <RotateCcw size={17} /> Order again
          </button>
          {order.cancellable ? (
            confirmCancel ? (
              <div role="alertdialog" aria-label="Cancel this order?" className="rounded-2xl bg-[#fcf1ef] p-4">
                <p className="text-[15px] font-medium text-ink">Cancel this order? This can&rsquo;t be undone.</p>
                {order.paymentMethod !== 'cash' && order.paymentStatus === 'paid' ? <p className="mt-1 text-[13px] text-[#48484c]">You paid online. After cancelling, call support on{' '}
                    <a href={`tel:${BUSINESS.phone.tel}`} className="font-medium text-ink underline underline-offset-2">{BUSINESS.phone.display}</a> for your refund.
                  </p> : null}
                {cancelError ? <p className="mt-2 text-[13px] text-brand-deep">{cancelError}</p> : null}
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setConfirmCancel(false)} className="h-10 flex-1 rounded-full bg-white text-[14px] font-medium text-ink">
                    Keep it
                  </button>
                  <button type="button" onClick={() => void cancel()} disabled={cancelling} className="flex h-10 flex-1 items-center justify-center rounded-full bg-brand-deep text-[14px] font-semibold text-white">
                    {cancelling ? <Loader2 size={16} className="animate-spin" /> : 'Cancel order'}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmCancel(true)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium text-subtle hover:text-brand-deep">
                <XCircle size={17} /> Cancel order
              </button>
            )
          ) : null}
          {cancelError && !confirmCancel ? <p className="text-center text-[13px] text-brand-deep">{cancelError}</p> : null}
          <Link href="/shop/orders" className="flex h-11 w-full items-center justify-center text-[15px] font-medium text-ink underline underline-offset-2">
            All your orders
          </Link>
        </div>
      </aside>
    </div>
  );
}
