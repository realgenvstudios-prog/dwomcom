// Who DWOM is, for search engines and AI assistants. Only facts the site
// states publicly.
import { SITE_URL } from './site';

export const BUSINESS = {
  name: 'DWOM',
  legalName: 'DWOM Ghana Ltd.',
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo.png`,
  email: 'support@dwom.app',
  /** Support line: `tel` for links and structured data, `display` for people. */
  phone: { tel: '+233500977939', display: '+233 50 097 7939' },
  city: 'Accra',
  country: 'GH',
  description:
    'DWOM delivers fresh Ghanaian market food and groceries in Accra: vegetables, fruit, meat, fish, grains, spices and everyday essentials, ordered on the website or the DWOM app.',
  sameAs: ['https://www.instagram.com/dwom_gh', 'https://www.tiktok.com/@dwom_gh', 'https://pin.it/2smXduehg'],
  apps: {
    android: 'https://play.google.com/store/apps/details?id=com.realgenius.dwom',
    ios: 'https://apps.apple.com/app/id6759815651',
  },
  payments: ['Mobile money (MoMo)', 'Visa and Mastercard cards', 'Cash on delivery'],
} as const;

/** The shop is kept out of search results until launch: set SHOP_PUBLIC=true to open it. */
export const SHOP_PUBLIC = process.env.SHOP_PUBLIC === 'true';
