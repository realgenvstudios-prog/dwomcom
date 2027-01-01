import type { Metadata } from 'next';
import SignIn from '@/components/shop/SignIn';

export const metadata: Metadata = { title: 'Sign in | DWOM', robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ next?: string | string[] }> };

// Only the shop and the delete-account page: a sign-in link can't send anyone off the site.
const safeNext = (v: string | string[] | undefined) => {
  const s = Array.isArray(v) ? v[0] : v;
  if (s === '/delete-account') return s;
  return s && /^\/shop(\/|$|\?)/.test(s) && !s.startsWith('//') ? s : '/shop';
};

export default async function SignInPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  return (
    <main className="mx-auto max-w-[1280px] px-5 pb-40 pt-8 md:pt-16">
      <SignIn next={next} />
    </main>
  );
}
