import { db } from '../db/db';
import type { Article, Summary } from '../db/types';
import { getSettings } from '../db/settings';
import { localProvider } from './local';
import { apiProvider } from './api';
import { extractArticleText } from './extract';
import type { SummaryProvider } from './types';

export const PROVIDERS: Record<string, SummaryProvider> = { local: localProvider, api: apiProvider };

/** Kiest de beste beschikbare brontekst en het bijbehorende niveau. */
export function bestText(a: Article): { text: string; level: Summary['level'] } {
  if (a.extractedText && a.extractedText.length >= 300 && a.extractedText.length > Math.max(a.content.length, a.description.length)) return { text: a.extractedText, level: 'extracted' };
  // content:encoded / Atom-content die duidelijk meer is dan de teaser = volledige beschikbare artikelinformatie
  if (a.content.length > 400 && a.content.length > a.description.length * 1.3) return { text: a.content, level: 'full' };
  return { text: [a.description, a.content].filter(Boolean).join('\n\n') || a.title, level: 'rss' };
}

export async function summarize(a: Article, opts: { force?: boolean; provider?: string } = {}): Promise<Summary> {
  if (a.summary && !opts.force) return a.summary;
  const s = await getSettings();
  const { text, level } = bestText(a);
  const wanted = PROVIDERS[opts.provider ?? s.summaryProvider] ?? localProvider;
  let summary: Summary;
  if (wanted.isAI && (await wanted.available())) {
    try { summary = await wanted.summarize({ article: a, text, level }); }
    catch (e) {
      summary = await localProvider.summarize({ article: a, text, level });
      summary.notes.unshift(`AI-provider niet bereikbaar (${e instanceof Error ? e.message : e}); lokale samenvatting getoond.`);
    }
  } else summary = await localProvider.summarize({ article: a, text, level });
  await db.articles.update(a.id, { summary });
  return summary;
}

/** Haalt de originele pagina op, bewaart de tekst lokaal en vernieuwt de samenvatting. */
export async function extractAndSummarize(a: Article): Promise<Summary> {
  const text = await extractArticleText(a.link);
  if (text.length < 300) throw new Error('Kon geen bruikbare artikeltekst uit de pagina halen.');
  await db.articles.update(a.id, { extractedText: text });
  return summarize({ ...a, extractedText: text }, { force: true });
}
