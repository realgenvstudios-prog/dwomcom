import { getCategories, getProducts } from '@/lib/shop/catalog';
import { BUSINESS } from '@/lib/shop/business';
import { money } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 3600;

// Every product with today's price, local name and link, for AI assistants.
export async function GET() {
  const [products, categories] = await Promise.all([getProducts().catch(() => []), getCategories().catch(() => [])]);
  const out: string[] = [`# ${BUSINESS.name}: full product list`, '', `Prices in Ghana cedis (GH₵), for delivery in Accra. Updated hourly from ${SITE_URL}/shop. Order online or in the DWOM app.`, ''];
  for (const c of categories) {
    const items = products.filter((p) => p.categoryId === c.id && p.stock !== 'out_of_stock').sort((a, b) => a.name.localeCompare(b.name));
    if (!items.length) continue;
    out.push(`## ${c.name}`, '');
    for (const p of items) out.push(`- [${p.name}](${SITE_URL}/shop/p/${p.slug})${p.localName ? ` (${p.localName})` : ''}: ${money(p.finalPrice)} per ${p.defaultLabel ?? p.unit}`);
    out.push('');
  }
  return new Response(out.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
