import Link from 'next/link';
import Image from 'next/image';
import SearchBox from './SearchBox';
import AccountButton from './AccountButton';
import DeliverTo from './DeliverTo';

// Phones: address, logo in the middle, account; search on its own row.
// Bigger screens: one row with search in the middle.
export default function ShopHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline/70 bg-white/92 backdrop-blur-md">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-2.5 px-4 pb-3 pt-[max(8px,env(safe-area-inset-top))] md:flex md:gap-x-6 md:px-8 md:py-3.5">
        <div className="min-w-0 justify-self-start md:order-3">
          <DeliverTo />
        </div>

        <Link href="/shop" className="relative h-10 w-10 md:order-1 md:h-9 md:w-9 md:shrink-0" aria-label="DWOM shop home">
          <Image src="/images/logo.png" alt="DWOM" fill className="object-contain" priority />
        </Link>

        <div className="justify-self-end md:order-4">
          <AccountButton />
        </div>

        <div className="col-span-3 md:order-2 md:mx-auto md:max-w-[560px] md:flex-1">
          <SearchBox />
        </div>
      </div>
    </header>
  );
}
