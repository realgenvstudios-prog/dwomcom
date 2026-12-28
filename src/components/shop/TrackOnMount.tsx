'use client';

import { useEffect } from 'react';
import { track, trackSearch } from '@/lib/shop/track';

type Props = Record<string, string | number | boolean | null | undefined>;

/** Records one event when a server-rendered page is shown. */
export default function TrackOnMount({ name, props, search }: { name?: string; props?: Props; search?: { query: string; resultCount: number } }) {
  const key = JSON.stringify({ name, props, search });
  useEffect(() => {
    if (search) trackSearch(search.query, search.resultCount, 'results_page');
    else if (name) track(name, props);
    // once per distinct thing shown
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
