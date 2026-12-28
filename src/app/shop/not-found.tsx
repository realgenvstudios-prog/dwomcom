import Link from 'next/link';

export default function ShopNotFound() {
  return (
    <main className="mx-auto max-w-[640px] px-6 pb-40 pt-20 text-center">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-ink">We couldn&rsquo;t find that</h1>
      <p className="mt-2 text-[16px] text-subtle">It may have sold out for good or moved. Everything else is still here.</p>
      <Link href="/shop" className="mt-7 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-white">
        Back to the shop
      </Link>
    </main>
  );
}
