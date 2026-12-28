import type { Metadata } from 'next';
import OrderView from '@/components/shop/OrderView';
import PageTop from '@/components/shop/PageTop';

export const metadata: Metadata = { title: 'Your order | DWOM', robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const placed = (await searchParams).placed === '1';
  return (
    <main className="mx-auto max-w-[1100px] px-4 pb-32 pt-4 md:px-8 md:pt-6">
      <PageTop back={{ href: '/shop/orders', label: 'Your orders' }} crumbs={[{ name: 'Shop', href: '/shop' }, { name: 'Your orders', href: '/shop/orders' }, { name: `#${id}` }]} />
      <OrderView id={id} placed={placed} />
    </main>
  );
}
