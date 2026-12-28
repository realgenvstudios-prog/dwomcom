import type { Metadata } from 'next';
import CartView from '@/components/shop/CartView';
import PageTop from '@/components/shop/PageTop';

export const metadata: Metadata = { title: 'Your cart | DWOM', robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pb-44 pt-4 md:px-8 md:pb-24 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Cart' }]} />
      <CartView />
    </main>
  );
}
