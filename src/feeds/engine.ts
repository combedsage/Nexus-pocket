import { db } from '../db/db';
import type { Article, Source } from '../db/types';
import { getSettings, setSetting } from '../db/settings';
import { canonicalUrl, fingerprint, hashId, htmlToText, jaccard } from '../lib/text';
import { parseFeed, type ParsedItem } from './parser';
import { fetchText, FetchError } from './fetcher';
import { detectCategory, matchTopics } from './categorize';
import { buildBriefing } from './briefing';

export interface UpdateProgress {
  running: boolean;
  done: number;
  total: number;
  newArticles: number;
  current?: string;
  startedAt?: number;
  finishedAt?: number;
  failed: number;
  message?: string;
}

type Listener = (p: UpdateProgress) => void;
let progress: UpdateProgress = { running: false, done: 0, total: 0, newArticles: 0, failed: 0 };
const listeners = new Set<Listener>();
let inflight: Promise<UpdateProgress> | null = null;

export function onProgress(l: Listener) { listeners.add(l); l(progress); return () => { listeners.delete(l); }; }
function emit(p: Partial<UpdateProgress>) { progress = { ...progress, ...p }; listeners.forEach((l) => l(progress)); }

/** Zet een geparsed item om naar een artikel (zonder op te slaan). */
export function toArticle(src: Source, it: ParsedItem, now: number): Article | null {
  const link = it.link?.trim();
  const title = it.title?.trim();
  if (!title || !link) return null;
  const description = htmlToText(it.descriptionHtml).slice(0, 4000);
  let content = htmlToText(it.contentHtml);
  if (content && description && content.replace(/\W/g, '') === description.replace(/\W/g, '')) content = '';
  const body = content || description;
  const id = hashId(canonicalUrl(link));
  return {
    id,
    sourceId: src.id,
    sourceName: src.name,
    category: detectCategory(src.category, title, body),
    originalCategory: src.category,
    title,
    link,
    description,
    content: content.slice(0, 60000),
    imageUrl: it.imageUrl,
    author: it.author,
    lang: src.lang,
    // Geen publicatiedatum? Dan ophaaltijd, maar nooit in de toekomst.
    publishedAt: Math.min(it.publishedAt ?? now, now),
    fetchedAt: now,
    fingerprint: fingerprint(title),
    topicIds: [],
    isFavorite: 0,
  };
}

/** Haalt één bron op en slaat alleen nieuwe artikelen op. */
export async function updateSource(src: Source, recent?: { id: string; fp: string; t: number }[]): Promise<{ added: number; error?: string }> {
  const s = await getSettings();
  const now = Date.now();
  try {
    const res = await fetchText(src.url, src.via, { etag: src.etag, lastModified: src.lastModified });
    if (res.notModified) {
      await db.sources.update(src.id, { status: 'ok', via: res.via, lastChecked: now, lastFetched: now, lastError: undefined, lastNewCount: 0 });
      return { added: 0 };
    }
    const feed = parseFeed(res.text);
    const topics = await db.topics.toArray();
    const cutoff = now - s.retentionDays * 86400_000;
    const candidates = feed.items
      .map((it) => toArticle(src, it, now))
      .filter((a): a is Article => !!a && a.publishedAt >= cutoff)
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, s.maxPerFeed);
    // alleen nieuwe: bestaande ids overslaan
    const existing = await db.articles.bulkGet(candidates.map((a) => a.id));
    const recentList = recent ?? (await db.articles.where('publishedAt').above(now - 3 * 86400_000).toArray()).map((a) => ({ id: a.id, fp: a.fingerprint, t: a.publishedAt }));
    const fresh: Article[] = [];
    candidates.forEach((a, i) => {
      if (existing[i] || fresh.some((f) => f.id === a.id)) return;
      a.topicIds = matchTopics(topics, a.title, a.content || a.description);
      // dubbele artikelen (zelfde nieuws, andere bron/URL) markeren
      const dup = recentList.find((r) => r.fp === a.fingerprint || (a.fingerprint.split(' ').length >= 4 && jaccard(r.fp, a.fingerprint) >= 0.75));
      if (dup) a.duplicateOf = dup.id;
      fresh.push(a);
      recentList.push({ id: a.id, fp: a.fingerprint, t: a.publishedAt });
    });
    if (fresh.length) await db.articles.bulkPut(fresh);
    await db.sources.update(src.id, {
      status: 'ok', via: res.via, lastChecked: now, lastFetched: now, lastError: undefined,
      lastNewCount: fresh.length, itemCount: feed.items.length, etag: res.etag, lastModified: res.lastModified,
      newestItemAt: candidates[0]?.publishedAt,
    });
    return { added: fresh.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = e instanceof FetchError && e.kind === 'blocked' ? 'blocked' : 'error';
    if (!(e instanceof FetchError && e.kind === 'offline')) await db.sources.update(src.id, { status, lastChecked: now, lastError: msg });
    return { added: 0, error: msg };
  }
}

/** Test een feed-URL zonder iets op te slaan (voor het toevoegen van eigen bronnen). */
export async function testFeed(url: string) {
  const res = await fetchText(url);
  const feed = parseFeed(res.text);
  return { title: feed.title, count: feed.items.length, via: res.via, sample: feed.items.slice(0, 3).map((i) => i.title) };
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()!); }));
}

/** Verwijdert artikelen ouder dan de bewaartermijn (favorieten blijven altijd). */
export async function cleanup() {
  const s = await getSettings();
  const cutoff = Date.now() - s.retentionDays * 86400_000;
  return db.articles.where('publishedAt').below(cutoff).filter((a) => !a.isFavorite).delete();
}

/** Volledige update: alle actieve bronnen, daarna briefing en opruimen. */
export function runUpdate(): Promise<UpdateProgress> {
  if (inflight) return inflight;
  inflight = (async () => {
    if (!navigator.onLine) { emit({ message: 'Offline – je ziet de lokaal opgeslagen artikelen.' }); return progress; }
    const sources = await db.sources.filter((s) => s.enabled).toArray();
    emit({ running: true, done: 0, total: sources.length, newArticles: 0, failed: 0, startedAt: Date.now(), message: undefined });
    const now = Date.now();
    const recent = (await db.articles.where('publishedAt').above(now - 3 * 86400_000).toArray()).map((a) => ({ id: a.id, fp: a.fingerprint, t: a.publishedAt }));
    let added = 0, failed = 0, done = 0;
    await pool(sources, 5, async (src) => {
      emit({ current: src.name });
      const r = await updateSource(src, recent);
      added += r.added; if (r.error) failed++; done++;
      emit({ done, newArticles: added, failed });
    });
    await cleanup();
    await buildBriefing(added);
    await setSetting('lastUpdate', Date.now());
    emit({ running: false, current: undefined, finishedAt: Date.now(), message: `${added} nieuwe artikelen · ${sources.length - failed}/${sources.length} bronnen bereikbaar` });
    return progress;
  })().finally(() => { inflight = null; });
  return inflight;
}

/** Herkoppel alle artikelen aan onderwerpen (na toevoegen/wijzigen van een onderwerp). */
export async function rematchTopics() {
  const topics = await db.topics.toArray();
  await db.articles.toCollection().modify((a) => { a.topicIds = matchTopics(topics, a.title, a.content || a.description); });
}
