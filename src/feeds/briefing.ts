import { db } from '../db/db';
import { CATEGORIES, isGamesWorkshop } from '../db/categories';
import { getSettings } from '../db/settings';
import type { Article, Briefing } from '../db/types';
import { todayKey } from '../lib/format';

const score = (a: Article, now: number) => {
  const ageH = (now - a.publishedAt) / 3600_000;
  return (a.imageUrl ? 2 : 0) + (a.content.length > 800 ? 1.5 : a.description.length > 200 ? 0.8 : 0) + a.topicIds.length * 2 - ageH / 6;
};

/** Stelt de dagelijkse briefing samen uit lokaal opgeslagen artikelen van de afgelopen 24 uur. */
export async function buildBriefing(newCount = 0): Promise<Briefing> {
  const now = Date.now();
  let pool = await db.articles.where('publishedAt').above(now - 24 * 3600_000).filter((a) => !a.duplicateOf).toArray();
  if (pool.length < 12) pool = await db.articles.where('publishedAt').above(now - 72 * 3600_000).filter((a) => !a.duplicateOf).toArray();
  const ranked = pool.sort((a, b) => score(b, now) - score(a, now));
  const lead = ranked.find((a) => a.imageUrl) ?? ranked[0];
  const { limitGW } = await getSettings();
  const sections = CATEGORIES.map((c) => {
    let list = ranked.filter((a) => a.category === c.id && a.id !== lead?.id);
    if (c.id === 'wargaming' && limitGW) {
      // maximaal één Games Workshop-artikel; de rest historisch/verven/overig
      let gw = 0;
      list = list.filter((a) => !isGamesWorkshop(a.title + ' ' + a.description) || gw++ < 1);
    }
    return { categoryId: c.id, articleIds: list.slice(0, 3).map((a) => a.id) };
  });
  const topics = await db.topics.toArray();
  const topicHits = topics.map((t) => ({ topicId: t.id, count: pool.filter((a) => a.topicIds.includes(t.id)).length })).filter((t) => t.count > 0);
  const id = todayKey();
  const prev = await db.briefings.get(id);
  const b: Briefing = {
    id, createdAt: prev?.createdAt ?? now, updatedAt: now, leadId: lead?.id, sections, topicHits,
    totalNew: (prev?.totalNew ?? 0) + newCount, totalArticles: pool.length,
  };
  await db.briefings.put(b);
  // briefings ouder dan 30 dagen opruimen
  await db.briefings.where('createdAt').below(now - 30 * 86400_000).delete();
  return b;
}
