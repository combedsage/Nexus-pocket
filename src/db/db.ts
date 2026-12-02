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

/** Vraag de browser om opslag niet automatisch op te ruimen (best effort, iOS kan weigeren). */
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}
