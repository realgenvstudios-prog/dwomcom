'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Package, User } from 'lucide-react';
import { useAccount } from './AccountProvider';
import { prettyPhone } from '@/lib/shop/phone';

export default function AccountButton() {
  const { user, ready, signOut } = useAccount();
  const path = usePathname() ?? '/shop';
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const base = 'grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink hover:bg-black/5';
  if (!ready || !user) {
    return (
      <Link href={`/shop/signin?next=${encodeURIComponent(path)}`} aria-label="Sign in" className={base}>
        <User size={21} />
      </Link>
    );
  }
  const initial = (user.name || 'D').trim().charAt(0).toUpperCase();
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label="Your account" onClick={() => setOpen((o) => !o)} className={base}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-[14px] font-semibold text-white">{initial}</span>
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 overflow-hidden rounded-2xl bg-white p-2 shadow-[0_12px_40px_rgba(0,0,0,.16)] ring-1 ring-black/5">
          <div className="px-3 py-2.5">
            <p className="truncate text-[15px] font-semibold text-ink">{user.name || 'Your account'}</p>
            {user.phone ? <p className="text-[13px] text-subtle">{prettyPhone(user.phone)}</p> : null}
          </div>
          <Link role="menuitem" href="/shop/orders" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] text-ink hover:bg-[#f5f4f1]">
            <Package size={17} /> Your orders
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut();
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[15px] text-ink hover:bg-[#f5f4f1]"
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
