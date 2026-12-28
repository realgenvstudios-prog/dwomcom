'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { reportError, screenName, track } from '@/lib/shop/track';

// Two small jobs for every shop page:
// 1. A new page opens at the top (picking a category used to keep the old
//    scroll position). Going back keeps where you were, as browsers do.
// 2. Remember how many shop pages deep this visit is, so the back button
//    knows whether "back" stays in the shop or should go to a parent page.
const DEPTH_KEY = 'dwom_shop_depth';

export function shopDepth(): number {
  try {
    return Number(sessionStorage.getItem(DEPTH_KEY) || 0);
  } catch {
    return 0;
  }
}

export default function NavHistory() {
  const pathname = usePathname();
  const search = useSearchParams()?.toString();
  const popped = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    const onPop = () => {
      popped.current = true;
    };
    // 3. Script errors anywhere in the shop are reported (see reportError).
    const onError = (e: ErrorEvent) => reportError('script', e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportError('promise', e.reason);
    window.addEventListener('popstate', onPop);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    track('screen_viewed', { screenName: screenName(pathname ?? ''), path: (pathname ?? '').slice(0, 120) });
    try {
      if (first.current) {
        first.current = false;
        // A fresh visit (typed address, link from elsewhere) starts at zero.
        if (!sessionStorage.getItem(DEPTH_KEY)) sessionStorage.setItem(DEPTH_KEY, '0');
        return;
      }
      const depth = shopDepth();
      sessionStorage.setItem(DEPTH_KEY, String(popped.current ? Math.max(0, depth - 1) : depth + 1));
    } catch {
      // Storage off: the back button falls back to parent pages.
    }
    if (!popped.current) window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    popped.current = false;
  }, [pathname, search]);

  return null;
}
