import { defaultSelection } from './pricing';
import type { CardProduct, ShopProduct } from './types';

export function toCard(p: ShopProduct): CardProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    localName: p.localName,
    image: p.image,
    unit: p.unit,
    defaultLabel: p.defaultLabel,
    defaultOptionIds: defaultSelection(p.optionGroups),
    price: p.price,
    discount: p.discount,
    finalPrice: p.finalPrice,
    stock: p.stock,
  };
}
