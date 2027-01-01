'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAccount } from './AccountProvider';
import { shopFetch } from '@/lib/shop/client';

// The signed-in shopper's saved addresses (the same ones as in the app),
// and which one the shop delivers to. Checkout uses the same list.

export interface ShopAddress {
  id: number;
  label: string;
  addressText: string;
  placeName: string | null;
  lat: number;
  lng: number;
  default: boolean;
}

/** Addresses one shopper can save: the one in use and 2 more (the server enforces it too). */
export const MAX_ADDRESSES = 3;

export interface DeliveryCheck {
  deliverable: boolean;
  zone?: { id: number; name: string; deliveryFee: number } | null;
  deliveryFee?: number;
  message?: string;
}

interface AddressState {
  addresses: ShopAddress[];
  current: ShopAddress | null;
  loading: boolean;
  /** Delivery availability per saved address, filled in as it's checked. */
  checks: Record<number, DeliveryCheck | undefined>;
  reload: () => Promise<void>;
  choose: (id: number) => Promise<void>;
  add: (a: Omit<ShopAddress, 'id' | 'default'>) => Promise<ShopAddress>;
  /** Deletes one; `next` is where to deliver instead, when it was the current one. */
  remove: (id: number, next?: number) => Promise<{ movedPlans?: number }>;
}

const AddressContext = createContext<AddressState | null>(null);

export function AddressProvider({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAccount();
  const [addresses, setAddresses] = useState<ShopAddress[]>([]);
  const [loading, setLoading] = useState(false);
  const [checks, setChecks] = useState<Record<number, DeliveryCheck | undefined>>({});

  const check = useCallback(async (id: number) => {
    try {
      const r = await shopFetch<DeliveryCheck>(`x/delivery/check-address/${id}`);
      setChecks((c) => ({ ...c, [id]: r }));
    } catch {
      // Unknown for now: shown without a badge.
    }
  }, []);

  const reload = useCallback(async () => {
    if (!user) {
      setAddresses([]);
      return;
    }
    setLoading(true);
    try {
      const list = await shopFetch<ShopAddress[]>('x/addresses');
      setAddresses(Array.isArray(list) ? list : []);
      const cur = list.find((a) => a.default) ?? list[0];
      if (cur) void check(cur.id);
    } catch {
      // Keep what we had.
    } finally {
      setLoading(false);
    }
  }, [user, check]);

  useEffect(() => {
    if (ready) void reload();
  }, [ready, reload]);

  const choose = useCallback(
    async (id: number) => {
      setAddresses((list) => list.map((a) => ({ ...a, default: a.id === id })));
      void check(id);
      await shopFetch(`x/addresses/${id}/default`, { method: 'PATCH', body: {} }).catch(() => undefined);
    },
    [check],
  );

  const add = useCallback(
    async (a: Omit<ShopAddress, 'id' | 'default'>) => {
      const saved = await shopFetch<ShopAddress>('x/addresses', { method: 'POST', body: { ...a, placeName: a.placeName ?? undefined, default: true } });
      setAddresses((list) => [...list.map((x) => ({ ...x, default: false })), { ...saved, default: true }]);
      void check(saved.id);
      return saved;
    },
    [check],
  );

  const remove = useCallback(
    async (id: number, next?: number) => {
      const r = await shopFetch<{ movedPlans?: number } | null>(`x/addresses/${id}${next ? `?next=${next}` : ''}`, { method: 'DELETE' });
      setAddresses((list) => list.filter((a) => a.id !== id).map((a) => (next ? { ...a, default: a.id === next } : a)));
      if (next) void check(next);
      return r ?? {};
    },
    [check],
  );

  const current = addresses.find((a) => a.default) ?? addresses[0] ?? null;
  const value = useMemo(() => ({ addresses, current, loading, checks, reload, choose, add, remove }), [addresses, current, loading, checks, reload, choose, add, remove]);
  return <AddressContext.Provider value={value}>{children}</AddressContext.Provider>;
}

export function useAddresses(): AddressState {
  const ctx = useContext(AddressContext);
  if (!ctx) throw new Error('useAddresses must be used inside AddressProvider');
  return ctx;
}
