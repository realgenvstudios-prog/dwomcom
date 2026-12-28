'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { shopFetch } from '@/lib/shop/client';

export interface ShopUser {
  id: number;
  name: string | null;
  phone: string | null;
  email?: string | null;
}

interface AccountState {
  user: ShopUser | null;
  /** False until we know whether someone is signed in. */
  ready: boolean;
  setUser: (u: ShopUser | null) => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AccountContext = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ShopUser | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await shopFetch<{ user: ShopUser | null }>('me');
      setUser(r.user);
    } catch {
      // Offline: treat as signed out for now; nothing is lost.
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await shopFetch('auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, setUser, signOut, refresh }), [user, ready, signOut, refresh]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountState {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider');
  return ctx;
}
