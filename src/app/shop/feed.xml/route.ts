import { getProducts } from '@/lib/shop/catalog';
import { BUSINESS } from '@/lib/shop/business';
import { sized } from '@/lib/shop/image';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 3600;

// A product feed in Google Merchant Center's format, for free listings in
// Google Shopping. Add this address in Merchant Center as a scheduled feed.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  const products = await getProducts().catch(() => []);
  const items = products
    .filter((p) => p.image)
    .map((p) => {
      const title = p.localName ? `${p.name} (${p.localName})` : p.name;
      const desc = p.description ?? `${p.name}, ${p.defaultLabel ?? p.unit}. Fresh from the market, delivered in Accra by DWOM.`;
      return [
        '<item>',
        `<g:id>${p.id}</g:id>`,
        `<g:title>${esc(title.slice(0, 150))}</g:title>`,
        `<g:description>${esc(desc.slice(0, 5000))}</g:description>`,
        `<g:link>${SITE_URL}/shop/p/${p.slug}</g:link>`,
        `<g:image_link>${esc(sized(p.image, 1200) ?? '')}</g:image_link>`,
        `<g:availability>${p.stock === 'out_of_stock' ? 'out_of_stock' : 'in_stock'}</g:availability>`,
        `<g:price>${p.price.toFixed(2)} GHS</g:price>`,
        p.discount > 0 ? `<g:sale_price>${p.finalPrice.toFixed(2)} GHS</g:sale_price>` : '',
        `<g:condition>new</g:condition>`,
        `<g:identifier_exists>no</g:identifier_exists>`,
        `<g:product_type>${esc(p.categoryName || 'Groceries')}</g:product_type>`,
        `<g:google_product_category>Food, Beverages &amp; Tobacco</g:google_product_category>`,
        '</item>',
      ]
        .filter(Boolean)
        .join('');
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${BUSINESS.name}</title><link>${SITE_URL}/shop</link><description>${esc(BUSINESS.description)}</description>${items.join('')}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
