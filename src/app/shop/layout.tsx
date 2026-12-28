import type { Metadata } from 'next';
import ShopHeader from '@/components/shop/ShopHeader';
import CartBar from '@/components/shop/CartBar';
import { CartProvider } from '@/components/shop/CartProvider';
import { AccountProvider } from '@/components/shop/AccountProvider';
import { AddressProvider } from '@/components/shop/AddressProvider';
import { ShopSettingsProvider } from '@/components/shop/ShopSettings';
import ShopFooter from '@/components/shop/ShopFooter';
import JsonLd from '@/components/shop/JsonLd';
import { BUSINESS, SHOP_PUBLIC } from '@/lib/shop/business';
import { SITE_URL } from '@/lib/shop/site';
import NavHistory from '@/components/shop/NavHistory';
import { Suspense } from 'react';
import { getSettings } from '@/lib/shop/catalog';

export const metadata: Metadata = {
  title: 'Shop groceries | DWOM',
  description: 'Fresh Ghanaian market food and groceries, delivered in Accra.',
  metadataBase: new URL(SITE_URL),
  // Kept out of search results until launch (SHOP_PUBLIC=true opens it).
  robots: SHOP_PUBLIC ? { index: true, follow: true } : { index: false, follow: false },
};

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings().catch(() => null);
  return (
    <ShopSettingsProvider value={settings ?? { minimumOrder: 0, serviceFee: 0, deliveryFee: 0, closed: false, closedMessage: null, supportPhone: null }}>
    <AccountProvider>
    <AddressProvider>
    <CartProvider>
      <div className="min-h-dvh bg-white text-ink">
        <Suspense fallback={null}>
          <NavHistory />
        </Suspense>
        <ShopHeader />
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': ['Organization', 'OnlineStore'],
              name: BUSINESS.name,
              legalName: BUSINESS.legalName,
              url: BUSINESS.url,
              logo: BUSINESS.logo,
              email: BUSINESS.email,
              telephone: BUSINESS.phone.tel,
              contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', telephone: BUSINESS.phone.tel, email: BUSINESS.email, areaServed: 'GH', availableLanguage: ['English'] },
              description: BUSINESS.description,
              sameAs: BUSINESS.sameAs,
              address: { '@type': 'PostalAddress', addressLocality: BUSINESS.city, addressCountry: BUSINESS.country },
              areaServed: { '@type': 'City', name: 'Accra' },
              paymentAccepted: BUSINESS.payments.join(', '),
              currenciesAccepted: 'GHS',
            },
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: BUSINESS.name,
              url: BUSINESS.url,
              potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/shop/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
            },
          ]}
        />
        {children}
        <ShopFooter />
        <CartBar />
      </div>
    </CartProvider>
    </AddressProvider>
    </AccountProvider>
    </ShopSettingsProvider>
  );
}
