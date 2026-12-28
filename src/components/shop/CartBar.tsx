'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useCart } from './CartProvider';
import { useAddresses } from './AddressProvider';
import { useShopSettings } from './ShopSettings';
import { estimate } from '@/lib/shop/fees';
import { money } from '@/lib/shop/format';

// Always in reach at the bottom of the screen, where thumbs are. Small
// orders aren't refused: they pay a small-order fee that tops the order up
// to the minimum, so the bar shows how much more would avoid it.
export default function CartBar() {
  const { count, subtotal, ready } = useCart();
  const settings = useShopSettings();
  const { current, checks } = useAddresses();
  const path = usePathname() ?? '';
  // Product and bundle pages have their own bar at the bottom of a phone screen.
  const ownBar = path.startsWith('/shop/p/') || path.startsWith('/shop/b/');
  // The cart, checkout, sign-in and order pages have their own way forward.
  if (!ready || count === 0 || /^\/shop\/(cart|checkout|signin|orders)(\/|$)/.test(path)) return null;

  const check = current ? checks[current.id] : undefined;
  const delivery = check?.deliverable && typeof check.deliveryFee === 'number' ? check.deliveryFee : null;
  const e = estimate(subtotal, settings, delivery);
  const progress = settings.minimumOrder > 0 ? Math.min(100, ((settings.minimumOrder - e.toAvoidFee) / settings.minimumOrder) * 100) : 100;

  return (
    <aside aria-label="Your cart" className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 ${ownBar ? 'hidden md:block' : ''} px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:px-6 md:pb-6`}>
      <div className="pointer-events-auto mx-auto max-w-md animate-[rise_.22s_ease-out] overflow-hidden rounded-[22px] bg-ink text-white shadow-[0_10px_30px_rgba(0,0,0,.25)]">
        {e.toAvoidFee > 0 ? (
          <div className="px-4 pt-3">
            <p className="text-[13px] text-white/75">
              Add <span className="font-semibold text-white tabular-nums">{money(e.toAvoidFee)}</span> more to skip the small-order fee
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/15" aria-hidden>
              <div className="h-full rounded-full bg-white transition-[width] duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : null}
        <Link href="/shop/cart" className="flex w-full items-center gap-3 px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white">
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-white/12">
            <ShoppingBag size={18} />
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-deep px-1 text-[11px] font-semibold tabular-nums">{count}</span>
          </span>
          <span className="flex-1 text-[16px] font-semibold">View cart</span>
          <span className="text-[16px] font-semibold tabular-nums">{money(subtotal)}</span>
        </Link>
      </div>
    </aside>
  );
}
