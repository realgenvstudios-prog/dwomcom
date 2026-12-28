// Shop search, run on the catalog the site already has. Unlike a plain
// "contains" match it forgives small typos ("tomatos", "kontomre"), matches
// English and local names and categories, and puts the best matches first.
// Used by the instant results in the header (in the browser) and by the
// search results page (on the server), so both always agree.

export interface SearchItem {
  id: number;
  name: string;
  localName: string | null;
  category: string;
  description?: string | null;
}

export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// "tomatoes" and "tomato" are the same search.
function stem(word: string): string {
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

const words = (text: string) => normalize(text).split(' ').filter(Boolean).map(stem);

// Edits needed to turn a into b (insert, delete, change, swap two letters), stopping early past max.
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

const allowedTypos = (word: string) => (word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0);

// How well one query word matches one word of a field: 0 is no match.
function wordScore(q: string, w: string, isLast: boolean): number {
  if (w === q) return 10;
  // The word being typed: "kont" already finds "kontomire".
  if (w.startsWith(q)) return isLast ? 8 : 6;
  if (q.length >= 3 && w.includes(q)) return 4;
  const typos = allowedTypos(q);
  if (typos > 0) {
    if (distance(q, w, typos) <= typos) return 5;
    // A typo in a word still being typed: compare with the same length of the word.
    if (isLast && w.length > q.length && distance(q, w.slice(0, q.length), typos) <= typos) return 3;
  }
  return 0;
}

interface Prepared<T> {
  item: T;
  name: string[];
  local: string[];
  category: string[];
  description: string[];
  full: string;
}

export function prepare<T extends SearchItem>(items: T[]): Prepared<T>[] {
  return items.map((item) => ({
    item,
    name: words(item.name),
    local: words(item.localName ?? ''),
    category: words(item.category),
    description: words(item.description ?? '').slice(0, 40),
    full: normalize(item.name),
  }));
}

/** The items that match, best first. Every word of the query has to match something. */
export function search<T extends SearchItem>(index: Prepared<T>[], query: string, limit = 50): T[] {
  const q = words(query);
  if (q.length === 0) return [];
  const phrase = normalize(query);
  const scored: { item: T; score: number }[] = [];

  for (const entry of index) {
    let total = 0;
    let matchedAll = true;
    q.forEach((qw, i) => {
      const isLast = i === q.length - 1;
      const best = (ws: string[], weight: number) => ws.reduce((m, w) => Math.max(m, wordScore(qw, w, isLast) * weight), 0);
      const s = Math.max(best(entry.name, 3), best(entry.local, 2.6), best(entry.category, 1.2), best(entry.description, 0.6));
      if (s === 0) matchedAll = false;
      total += s;
    });
    if (!matchedAll) continue;
    // Whole-name matches and names that start with the query come first; shorter names break ties.
    if (entry.full === phrase) total += 40;
    else if (entry.full.startsWith(phrase)) total += 20;
    total -= entry.name.length * 0.3;
    scored.push({ item: entry.item, score: total });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.item);
}
