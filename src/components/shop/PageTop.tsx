import BackButton from './BackButton';
import Breadcrumbs from './Breadcrumbs';

// Every inner shop page starts with a clear way back.
export default function PageTop({ back, crumbs }: { back: { href: string; label: string }; crumbs: { name: string; href?: string }[] }) {
  return (
    <div className="mb-3 flex min-w-0 items-center gap-4">
      <BackButton fallback={back.href} label={back.label} />
      <Breadcrumbs items={crumbs} />
    </div>
  );
}
