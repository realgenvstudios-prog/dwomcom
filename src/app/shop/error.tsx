'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { reportError } from '@/lib/shop/track';

// Shown instead of a broken page, e.g. when the backend is waking up and a
// page has no saved copy yet. The cart is kept in the meantime.
export default function ShopError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError('page', error);
  }, [error]);
  return (
    <main className="mx-auto max-w-[520px] px-6 pb-40 pt-20 text-center">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">This is taking a moment</h1>
      <p className="mt-2 text-[16px] text-subtle">We couldn&rsquo;t load this page just now. Your cart is safe. Please try again in a few seconds.</p>
      <div className="mt-7 flex justify-center gap-3">
        <button type="button" onClick={reset} className="flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
          <RotateCcw size={17} /> Try again
        </button>
        <Link href="/shop" className="flex h-12 items-center rounded-full bg-[#f3f2ef] px-6 text-[16px] font-semibold text-ink">
          Shop home
        </Link>
      </div>
    </main>
  );
}
