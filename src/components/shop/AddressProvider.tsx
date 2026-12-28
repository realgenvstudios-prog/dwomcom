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

  const current = addresses.find((a) => a.default) ?? addresses[0] ?? null;
  const value = useMemo(() => ({ addresses, current, loading, checks, reload, choose, add }), [addresses, current, loading, checks, reload, choose, add]);
  return <AddressContext.Provider value={value}>{children}</AddressContext.Provider>;
}

export function useAddresses(): AddressState {
  const ctx = useContext(AddressContext);
  if (!ctx) throw new Error('useAddresses must be used inside AddressProvider');
  return ctx;
}
