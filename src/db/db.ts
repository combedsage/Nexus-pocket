import Dexie, { type Table } from 'dexie';
import type { Article, Briefing, Category, HistoryEntry, Setting, Source, Topic } from './types';
import { CATEGORIES } from './categories';
import { DEFAULT_SOURCES } from './sources';

export class NexusDB extends Dexie {
  articles!: Table<Article, string>;
  sources!: Table<Source, string>;
  categories!: Table<Category, string>;
  topics!: Table<Topic, string>;
  briefings!: Table<Briefing, string>;
  history!: Table<HistoryEntry, number>;
  settings!: Table<Setting, string>;

  constructor() {
    super('nexus-pocket');
    this.version(1).stores({
      articles: 'id, sourceId, category, publishedAt, fetchedAt, fingerprint, isFavorite, readAt, *topicIds',
      sources: 'id, category, enabled',
      categories: 'id, order',
      topics: 'id, createdAt',
      briefings: 'id, createdAt',
      history: '++id, articleId, readAt',
      settings: 'key',
    });
    this.on('populate', (tx) => {
      tx.table('categories').bulkAdd(CATEGORIES);
      tx.table('sources').bulkAdd(DEFAULT_SOURCES);
    });
  }
}

export const db = new NexusDB();

/**
 * Houdt de standaardbronnen gelijk met de app-versie: nieuwe toevoegen, gewijzigde bijwerken,
 * vervallen verwijderen. Eigen bronnen en de aan/uit-keuze van de gebruiker blijven behouden.
 */
export async function syncDefaultSources() {
  await db.transaction('rw', db.sources, async () => {
    const existing = await db.sources.toArray();
    const byId = new Map(existing.map((s) => [s.id, s]));
    const wanted = new Set(DEFAULT_SOURCES.map((s) => s.id));
    for (const d of DEFAULT_SOURCES) {
      const cur = byId.get(d.id);
      if (!cur) await db.sources.add(d);
      else if (cur.url !== d.url || cur.name !== d.name || cur.category !== d.category) {
        await db.sources.update(d.id, { url: d.url, name: d.name, site: d.site, category: d.category, lang: d.lang, status: 'unknown', via: undefined, lastError: undefined, etag: undefined, lastModified: undefined });
      }
    }
    for (const s of existing) if (!s.isCustom && !wanted.has(s.id)) await db.sources.delete(s.id);
  });
}

/** Vraag de browser om opslag niet automatisch op te ruimen (best effort, iOS kan weigeren). */
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
