import type { Metadata } from 'next';
import CheckoutView from '@/components/shop/CheckoutView';
import PageTop from '@/components/shop/PageTop';

export const metadata: Metadata = { title: 'Checkout | DWOM', robots: { index: false, follow: false } };

export default function CheckoutPage() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pb-48 pt-4 md:px-8 md:pb-24 md:pt-6">
      <PageTop back={{ href: '/shop/cart', label: 'Cart' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Cart', href: '/shop/cart' }, { name: 'Checkout' }]} />
      <CheckoutView />
    </main>
  );
}
