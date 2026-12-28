import { Bike, Leaf, Wallet } from 'lucide-react';

// The whole idea on the first screen: what this is, why it's good, how you
// pay. Short enough that the first products still show on a phone, so it's
// obvious there's more below.
const facts = [
  { icon: Leaf, label: 'Fresh from the market', short: 'Market fresh', tint: 'text-[#2f7a3e] bg-[#e8f3e6]' },
  { icon: Bike, label: 'Delivered to your door', short: 'To your door', tint: 'text-brand-deep bg-[#fde4df]' },
  { icon: Wallet, label: 'MoMo, card or cash', short: 'MoMo or cash', tint: 'text-[#b86b00] bg-[#fdf0d9]' },
];

export default function ShopHero() {
  return (
    <section className="relative">
      <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#fde7e2_0%,#fcf1ef_55%,#fff6ee_100%)] md:rounded-[36px]">
        <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <div className="py-5 pl-5 pr-1 md:py-10 md:pl-12">
            <h1 className="text-[28px] font-semibold leading-[1.04] tracking-[-0.035em] text-ink [text-wrap:balance] md:text-[48px]">
              Market food, delivered.
            </h1>
            <p className="mt-2 text-[15px] leading-snug text-[#5b5b60] md:mt-3 md:max-w-[34ch] md:text-[18px]">
              Everything from tomatoes to tilapia, fresh from the market to your kitchen.
            </p>
            <ul className="mt-5 hidden flex-wrap gap-2 md:flex">
              {facts.map(({ icon: Icon, label, tint }) => (
                <li key={label} className="flex items-center gap-2 rounded-full bg-white/80 py-1.5 pl-1.5 pr-3.5 text-[14px] text-ink">
                  <span className={`grid h-7 w-7 place-items-center rounded-full ${tint}`}>
                    <Icon size={15} strokeWidth={2.2} />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative -mb-2 -mr-3 self-end md:-mb-4 md:mr-4">
            <picture>
              <source media="(min-width: 768px)" srcSet="/images/shop/dwom-bag-800.webp" />
              <img
                src="/images/shop/dwom-bag-480.webp"
                alt="A red DWOM bag full of tomatoes, peppers, plantain, meat and fish"
                width={480}
                height={466}
                fetchPriority="high"
                className="ml-auto h-auto w-full max-w-[460px] md:max-w-[340px] drop-shadow-[0_18px_24px_rgba(140,40,30,.18)]"
              />
            </picture>
          </div>
        </div>
      </div>
      {/* On phones the three promises sit under the banner, one swipe-free row. */}
      <ul className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1.5 md:hidden">
        {facts.map(({ icon: Icon, label, short, tint }) => (
          <li key={label} aria-label={label} className="flex items-center gap-1 whitespace-nowrap text-[12.5px] text-ink">
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${tint}`}>
              <Icon size={13} strokeWidth={2.3} />
            </span>
            {short}
          </li>
        ))}
      </ul>
    </section>
  );
}
