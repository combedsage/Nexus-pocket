export type CategoryId = 'space' | 'tech' | 'world' | 'wargaming' | 'gaming' | 'discoveries';

export interface Category {
  id: CategoryId;
  name: string;
  nameNl: string;
  emoji: string;
  color: string; // hex
  order: number;
  keywords: string[]; // voor categorieherkenning
}

export type SourceStatus = 'unknown' | 'ok' | 'blocked' | 'error' | 'checking';
export type FetchVia = 'direct' | 'mirror' | 'relay' | 'proxy';

export interface Source {
  id: string;
  name: string;
  url: string;
  site?: string;
  category: CategoryId;
  lang: 'en' | 'nl' | string;
  enabled: boolean;
  isCustom: boolean;
  status: SourceStatus;
  via?: FetchVia;
  lastChecked?: number;
  lastFetched?: number;
  lastError?: string;
  lastNewCount?: number;
  itemCount?: number;
  etag?: string;
  lastModified?: string;
  newestItemAt?: number;
}

export type SummaryLevel = 'full' | 'rss' | 'extracted' | 'ai';

export interface SummarySection { key: 'intro' | 'what' | 'why' | 'next'; title: string; text: string; found: boolean }

export interface Summary {
  level: SummaryLevel;
  provider: string;
  language: string; // taal van de brontekst
  generatedAt: number;
  sourceChars: number;
  sections: SummarySection[];
  notes: string[];
}

export interface Article {
  id: string;
  sourceId: string;
  sourceName: string;
  category: CategoryId;
  originalCategory: CategoryId;
  title: string;
  link: string;
  description: string; // platte tekst
  content: string; // platte tekst (content:encoded / atom content), kan leeg zijn
  extractedText?: string; // tekst uit originele pagina (op verzoek)
  imageUrl?: string;
  author?: string;
  lang: string;
  publishedAt: number;
  fetchedAt: number;
  fingerprint: string;
  duplicateOf?: string;
  topicIds: string[];
  isFavorite: 0 | 1;
  readAt?: number;
  summary?: Summary;
}

export interface Topic {
  id: string;
  name: string;
  keywords: string[];
  category?: CategoryId;
  createdAt: number;
  lastSeenAt?: number; // laatst bekeken -> 'nieuw' teller
}

export interface BriefingSection { categoryId: CategoryId; articleIds: string[] }
export interface Briefing {
  id: string; // YYYY-MM-DD
  createdAt: number;
  updatedAt: number;
  leadId?: string;
  sections: BriefingSection[];
  topicHits: { topicId: string; count: number }[];
  totalNew: number;
  totalArticles: number;
}

export interface HistoryEntry { id?: number; articleId: string; readAt: number }

export interface Setting { key: string; value: unknown }
