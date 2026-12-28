// What the shop shows. Built on the server from the backend's catalog, so
// the browser only ever receives these fields (never costs or stock records).

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface ShopOption {
  id: number;
  label: string;
  priceMultiplier: number | null;
  extraCharge: number;
  isDefault: boolean;
}

export interface ShopOptionGroup {
  id: number;
  name: string;
  type: string;
  required: boolean;
  options: ShopOption[];
}

export interface ShopProduct {
  id: number;
  slug: string;
  name: string;
  localName: string | null;
  description: string | null;
  image: string | null;
  unit: string;
  /** The product's own price per unit, before options and discount (pricePerUnit). */
  basePrice: number;
  /** Price of one unit with the default options, before the discount. */
  price: number;
  /** Percentage off, 0 to 100. */
  discount: number;
  /** What the customer pays for one unit with the default options. */
  finalPrice: number;
  categoryId: number;
  stock: StockStatus;
  seasonal: boolean;
  optionGroups: ShopOptionGroup[];
  /** The default choices, e.g. "5-6 pieces", shown where the unit would be. */
  defaultLabel: string | null;
  categoryName: string;
}

export interface ShopBundleItem {
  productId: number;
  slug: string;
  name: string;
  quantity: number;
  image: string | null;
  /** One unit of this item (the product's own price, no options). */
  unitPrice: number;
  /** What this item costs bought on its own, for the "you save" sum. */
  lineTotal: number;
}

export interface ShopBundle {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  price: number;
  /** Percentage off the bundle price, 0 to 100. */
  discount: number;
  /** What the customer pays for one bundle (the backend charges the same). */
  finalPrice: number;
  /** The items bought one by one. Only shown as a saving when it's more. */
  itemsTotal: number;
  items: ShopBundleItem[];
}

export interface ShopCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  sortOrder: number;
}

export interface ShopSettings {
  minimumOrder: number;
  serviceFee: number;
  deliveryFee: number;
  closed: boolean;
  closedMessage: string | null;
  supportPhone: string | null;
}

export interface ShopZone {
  id: number;
  slug: string;
  name: string;
  deliveryFee: number;
}

/**
 * Just what a product card needs: sent to the browser for every card, so
 * kept small (no descriptions or option lists). The default options are
 * worked out on the server.
 */
export interface CardProduct {
  id: number;
  slug: string;
  name: string;
  localName: string | null;
  image: string | null;
  unit: string;
  defaultLabel: string | null;
  defaultOptionIds: number[];
  price: number;
  discount: number;
  finalPrice: number;
  stock: StockStatus;
}
