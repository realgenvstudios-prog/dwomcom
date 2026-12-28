import type { Metadata } from 'next';
import OrdersList from '@/components/shop/OrdersList';
import PageTop from '@/components/shop/PageTop';

export const metadata: Metadata = { title: 'Your orders | DWOM', robots: { index: false, follow: false } };

export default function OrdersPage() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pb-32 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop', label: 'Shop' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Your orders' }]} />
      <h1 className="mb-6 text-[28px] font-semibold tracking-[-0.03em] text-ink md:text-[36px]">Your orders</h1>
      <OrdersList />
    </main>
  );
}
