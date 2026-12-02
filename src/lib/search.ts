import { db } from '../db/db';
import { CATEGORIES } from '../db/categories';
import type { Article, CategoryId } from '../db/types';
import { splitSentences, tokenize } from './text';

export interface SearchHit { article: Article; score: number; snippets: string[] }

const CAT_ALIASES: Record<string, CategoryId> = {
  ruimte: 'space', ruimtevaart: 'space', space: 'space', tech: 'tech', technologie: 'tech', technology: 'tech',
  wereld: 'world', world: 'world', wargaming: 'wargaming', warhammer: 'wargaming', miniaturen: 'wargaming',
  gaming: 'gaming', games: 'gaming', ontdekkingen: 'discoveries', wetenschap: 'discoveries', discoveries: 'discoveries',
};
const TIME_WORDS: [RegExp, number][] = [[/\b(vandaag|today)\b/, 1], [/\b(gisteren|yesterday)\b/, 2], [/\b(deze week|this week|week)\b/, 7]];

/** Lokale zoekmachine over opgeslagen artikelen (BM25-achtig, met recentie). */
export async function searchArticles(query: string, limit = 12): Promise<{ hits: SearchHit[]; category?: CategoryId; days?: number; terms: string[] }> {
  const q = query.toLowerCase();
  let days: number | undefined;
  for (const [re, d] of TIME_WORDS) if (re.test(q)) days = d;
  let category: CategoryId | undefined;
  for (const [k, v] of Object.entries(CAT_ALIASES)) if (new RegExp(`\\b${k}\\b`).test(q)) category = v;
  const ignore = new Set(['nieuws', 'news', 'wat', 'what', 'laatste', 'latest', 'over', 'about', 'gebeurd', 'happened', 'vandaag', 'today', 'gisteren', 'week', 'deze', 'vertel', 'geef', 'zoek', ...Object.keys(CAT_ALIASES)]);
  const terms = Array.from(new Set(tokenize(query).filter((t) => !ignore.has(t))));
  const since = days ? Date.now() - days * 86400_000 : 0;
  let pool = await db.articles.where('publishedAt').above(since).filter((a) => !a.duplicateOf && (!category || a.category === category)).toArray();
  const now = Date.now();
  if (!terms.length) {
    pool = pool.sort((a, b) => b.publishedAt - a.publishedAt).slice(0, limit);
    return { hits: pool.map((a) => ({ article: a, score: 1, snippets: [a.description.slice(0, 220)] })), category, days, terms };
  }
  const N = pool.length || 1;
  const df = new Map<string, number>();
  const docs = pool.map((a) => {
    const title = a.title.toLowerCase();
    const body = (a.description + ' ' + (a.extractedText || a.content)).toLowerCase();
    terms.forEach((t) => { if (title.includes(t) || body.includes(t)) df.set(t, (df.get(t) ?? 0) + 1); });
    return { a, title, body };
  });
  const hits: SearchHit[] = [];
  for (const { a, title, body } of docs) {
    let score = 0;
    for (const t of terms) {
      const idf = Math.log(1 + N / (df.get(t) ?? N));
      const inTitle = title.includes(t) ? 3 : 0;
      const count = Math.min(body.split(t).length - 1, 5);
      score += idf * (inTitle + count * 0.6);
    }
    if (score <= 0) continue;
    score *= 1 + Math.max(0, 1 - (now - a.publishedAt) / (7 * 86400_000)) * 0.5;
    const sentences = splitSentences(a.description + '\n' + (a.extractedText || a.content));
    const snippets = sentences.filter((s) => terms.some((t) => s.toLowerCase().includes(t))).slice(0, 2);
    hits.push({ article: a, score, snippets: snippets.length ? snippets : [a.description.slice(0, 220)] });
  }
  hits.sort((x, y) => y.score - x.score);
  return { hits: hits.slice(0, limit), category, days, terms };
}

export function categoryName(id?: CategoryId) { return CATEGORIES.find((c) => c.id === id)?.nameNl; }
