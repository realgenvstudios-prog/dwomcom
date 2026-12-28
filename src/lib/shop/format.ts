const cedis = new Intl.NumberFormat('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** GH₵ 10.00 */
export function money(amount: number): string {
  return `GH₵ ${cedis.format(Math.round(amount * 100) / 100)}`;
}

/** "tomatoes-1": readable for people and search engines, and the id keeps it unique. */
export function slugify(name: string, id: number): string {
  const words = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return words ? `${words}-${id}` : String(id);
}

/** The id at the end of a slug, or null. */
export function idFromSlug(slug: string): number | null {
  const m = /(?:^|-)(\d+)$/.exec(slug);
  const id = m ? Number(m[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
