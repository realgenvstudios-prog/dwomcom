'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { shopDepth } from './NavHistory';

// Goes back to where the shopper came from inside the shop. Someone who
// landed here straight from Google or a shared link goes to the parent page
// instead, never out of the site.
export default function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (shopDepth() > 0 ? router.back() : router.push(fallback))}
      className="-ml-2 flex h-11 items-center gap-0.5 rounded-full pl-1 pr-3.5 text-[15px] font-medium text-ink transition hover:bg-black/5 active:scale-[.97] focus-visible:outline-2 focus-visible:outline-ink"
    >
      <ChevronLeft size={24} strokeWidth={2.2} aria-hidden />
      <span>{label}</span>
    </button>
  );
}
