// Shown at once when moving between pages on a slow connection, so a tap
// always does something visible.
export default function ShopLoading() {
  const bar = 'animate-pulse rounded-2xl bg-[#f1f0ec]';
  return (
    <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-6 md:px-8" aria-busy="true" aria-label="Loading">
      <div className={`${bar} h-8 w-40`} />
      <div className={`${bar} mt-6 h-9 w-2/3 max-w-[420px]`} />
      <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <li key={i}>
            <div className={`${bar} aspect-square`} />
            <div className={`${bar} mt-3 h-4 w-1/2`} />
            <div className={`${bar} mt-2 h-4 w-4/5`} />
          </li>
        ))}
      </ul>
    </main>
  );
}
