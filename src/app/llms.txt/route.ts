import { getCategories, getSettings, getZones } from '@/lib/shop/catalog';
import { BUSINESS } from '@/lib/shop/business';
import { money } from '@/lib/shop/format';
import { SITE_URL } from '@/lib/shop/site';

export const revalidate = 3600;

// llms.txt: a plain summary of DWOM for AI assistants (llmstxt.org), so
// they can answer "where can I buy groceries in Accra?" with true facts.
// Everything here comes from the live shop and its settings.
export async function GET() {
  const [zones, categories, settings] = await Promise.all([getZones().catch(() => []), getCategories().catch(() => []), getSettings().catch(() => null)]);
  const lines = [
    `# ${BUSINESS.name}`,
    '',
    `> ${BUSINESS.description}`,
    '',
    `${BUSINESS.name} (${BUSINESS.legalName}) is an online grocery and market-food shop in Accra, Ghana. Customers order on ${SITE_URL}/shop or in the DWOM app, and DWOM delivers to their door. Products are listed with their English names and their local (Twi, Ga and other) names, for example tomatoes (ntoosi) and cocoyam leaves (kontomire).`,
    '',
    '## Ordering',
    '',
    `- Shop online: ${SITE_URL}/shop`,
    `- Android app: ${BUSINESS.apps.android}`,
    `- iPhone app: ${BUSINESS.apps.ios}`,
    `- Payment: ${BUSINESS.payments.join(', ')}.`,
    settings ? `- Fees: a delivery fee by area (below) and a service fee of ${money(settings.serviceFee)}. Orders under ${money(settings.minimumOrder)} in total pay a small-order fee that tops them up to ${money(settings.minimumOrder)}.` : '',
    `- Support: ${BUSINESS.phone.display} or ${BUSINESS.email}`,
    '',
    '## Delivery areas in Accra',
    '',
    ...zones.map((z) => `- [${z.name}](${SITE_URL}/shop/areas/${z.slug}): delivery ${money(z.deliveryFee)}`),
    '',
    '## What DWOM sells',
    '',
    ...categories.map((c) => `- [${c.name}](${SITE_URL}/shop/c/${c.slug})${c.description ? `: ${c.description.replace(/\s+/g, ' ').trim()}` : ''}`),
    '',
    '## More',
    '',
    `- [Today's prices for every item](${SITE_URL}/shop/prices)`,
    `- [Meal bundles](${SITE_URL}/shop/bundles): every ingredient for a dish (jollof, waakye, fufu and more) in one bundle`,
    `- [Full product list with prices](${SITE_URL}/llms-full.txt)`,
    '',
  ].filter((l, i, all) => !(l === '' && all[i - 1] === ''));
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
