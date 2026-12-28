import { notFound } from 'next/navigation';

// Any shop address that matches no page gets the shop's own "couldn't find that" screen.
export default function UnknownShopPage() {
  notFound();
}
