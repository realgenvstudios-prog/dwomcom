import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export default function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 text-[13.5px] text-subtle md:block">
      <ol className="flex min-w-0 items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className={`flex min-w-0 items-center gap-1 ${i === items.length - 1 ? 'truncate' : 'shrink-0'}`}>
            {i > 0 ? <ChevronRight size={14} className="shrink-0" aria-hidden /> : null}
            {it.href ? (
              <Link href={it.href} className="hover:text-ink hover:underline">
                {it.name}
              </Link>
            ) : (
              <span aria-current="page" className="truncate text-ink">
                {it.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
