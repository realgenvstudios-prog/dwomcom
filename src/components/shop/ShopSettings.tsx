'use client';

import { createContext, useContext } from 'react';
import type { ShopSettings } from '@/lib/shop/types';

// The admin's shop settings (minimum order, service fee, closed or open),
// read once on the server for every page.
const Ctx = createContext<ShopSettings>({ minimumOrder: 0, serviceFee: 0, deliveryFee: 0, closed: false, closedMessage: null, supportPhone: null });

export function ShopSettingsProvider({ value, children }: { value: ShopSettings; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useShopSettings = () => useContext(Ctx);
