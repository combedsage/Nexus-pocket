import type { CategoryId, Topic } from '../db/types';
import { CATEGORIES } from '../db/categories';

function countHits(hay: string, keywords: string[]): number {
  let n = 0;
  for (const k of keywords) {
    const kw = k.toLowerCase();
    if (kw.length <= 3 || /^\w+$/.test(kw)) {
      // hele woorden voor korte/simpele termen
      const re = new RegExp(`(^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim()}($|[^a-z0-9])`, 'i');
      if (re.test(hay)) n++;
    } else if (hay.includes(kw)) n++;
  }
  return n;
}

/** Scoort elke categorie op trefwoorden in titel (dubbel) en tekst. */
export function scoreCategories(title: string, body: string): Record<CategoryId, number> {
  const t = ' ' + title.toLowerCase() + ' ';
  const b = ' ' + body.toLowerCase().slice(0, 1500) + ' ';
  const out = {} as Record<CategoryId, number>;
  for (const c of CATEGORIES) out[c.id] = countHits(t, c.keywords) * 2 + countHits(b, c.keywords);
  return out;
}

/**
 * Categorieherkenning: de bron bepaalt de standaardcategorie. Een artikel wordt alleen verplaatst als
 * het duidelijk beter bij een andere categorie past (bv. een SpaceX-artikel in een techfeed).
 */
export function detectCategory(sourceCategory: CategoryId, title: string, body: string): CategoryId {
  const scores = scoreCategories(title, body);
  const own = scores[sourceCategory];
  let best = sourceCategory, bestScore = own;
  for (const [id, sc] of Object.entries(scores) as [CategoryId, number][]) if (sc > bestScore) { best = id; bestScore = sc; }
  if (best !== sourceCategory && bestScore >= 4 && bestScore >= own * 2 + 2) return best;
  return sourceCategory;
}

/** Koppelt een artikel aan onderwerpen waarvan minstens één trefwoord voorkomt. */
export function matchTopics(topics: Topic[], title: string, body: string): string[] {
  const hay = ' ' + (title + ' ' + body.slice(0, 3000)).toLowerCase() + ' ';
  return topics.filter((tp) => countHits(hay, tp.keywords.length ? tp.keywords : [tp.name]) > 0).map((tp) => tp.id);
}
