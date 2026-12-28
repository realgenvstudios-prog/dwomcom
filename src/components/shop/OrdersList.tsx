'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Loader2, Package, RotateCcw } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { useReorder } from './OrderView';
import { shopFetch } from '@/lib/shop/client';
import { money } from '@/lib/shop/format';
import { sized } from '@/lib/shop/image';
import { isActive, statusLabel, type ShopOrder } from '@/lib/shop/orders';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function OrderCard({ o, onReorder }: { o: ShopOrder; onReorder: (o: ShopOrder) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const pics = [...o.items.map((i) => i.image), ...o.bundles.map((b) => b.image)].filter(Boolean).slice(0, 4) as string[];
  const count = o.items.reduce((t, i) => t + i.quantity, 0) + o.bundles.reduce((t, b) => t + b.quantity, 0);
  const tone = o.status === 'cancelled' ? 'bg-[#f3f2ef] text-subtle' : o.status === 'delivered' ? 'bg-[#e8f3e6] text-[#2f7a3e]' : 'bg-[#fcf1ef] text-brand-deep';
  return (
    <li className="rounded-[22px] border border-hairline/80 bg-white p-4">
      <Link href={`/shop/orders/${o.id}`} className="block">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold text-ink">Order #{o.id}</p>
            <p className="text-[13px] text-subtle">{day(o.createdAt)}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12.5px] font-medium ${tone}`}>{statusLabel(o.status)}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {pics.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={sized(p, 96) ?? undefined} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 rounded-xl bg-[#f5f4f1] object-cover" />
          ))}
          <span className="ml-auto text-right">
            <span className="block text-[15px] font-semibold tabular-nums text-ink">{money(o.total)}</span>
            <span className="block text-[13px] text-subtle">
              {count} {count === 1 ? 'item' : 'items'}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-subtle" />
        </div>
      </Link>
      {!isActive(o) ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onReorder(o).finally(() => setBusy(false));
          }}
          className="mt-3 flex h-10 items-center gap-1.5 rounded-full bg-[#f3f2ef] px-4 text-[14px] font-medium text-ink"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />} Order again
        </button>
      ) : null}
    </li>
  );
}

export default function OrdersList() {
  const { user, ready } = useAccount();
  const router = useRouter();
  const reorder = useReorder();
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) router.replace('/shop/signin?next=%2Fshop%2Forders');
    if (ready && user)
      shopFetch<{ orders: ShopOrder[] }>('orders')
        .then((r) => setOrders(r.orders))
        .catch((e) => setError((e as Error).message));
  }, [ready, user, router]);

  if (error) return <p className="py-12 text-center text-[16px] text-subtle">{error}</p>;
  if (!orders)
    return (
      <div className="grid min-h-[40vh] place-items-center text-subtle">
        <Loader2 className="animate-spin" />
      </div>
    );
  if (orders.length === 0)
    return (
      <div className="mx-auto max-w-[420px] py-16 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fcf1ef] text-brand-deep">
          <Package size={28} />
        </span>
        <h2 className="mt-5 text-[22px] font-semibold text-ink">No orders yet</h2>
        <p className="mt-2 text-[16px] text-subtle">Your orders from the website and the DWOM app will show here.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
          Start shopping
        </Link>
      </div>
    );

  const now = orders.filter(isActive);
  const past = orders.filter((o) => !isActive(o));
  return (
    <div className="space-y-8">
      {now.length ? (
        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">In progress</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {now.map((o) => (
              <OrderCard key={o.id} o={o} onReorder={reorder} />
            ))}
          </ul>
        </section>
      ) : null}
      {past.length ? (
        <section>
          <h2 className="mb-3 text-[18px] font-semibold text-ink">Past orders</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {past.map((o) => (
              <OrderCard key={o.id} o={o} onReorder={reorder} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
