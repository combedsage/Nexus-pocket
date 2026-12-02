import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  refreshOnOpen: boolean;
  refreshMinutes: number; // periodiek zolang de app open staat
  retentionDays: number;
  maxPerFeed: number;
  useRelay: boolean;
  useMirror: boolean;
  limitGW: boolean;
  proxyTemplate: string; // bv. https://jouw-worker.workers.dev/?url={url}
  lastUpdate: number;
  summaryProvider: 'local' | 'api';
  apiBaseUrl: string; // OpenAI-compatibel, optioneel
  apiModel: string;
  apiKey: string;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  refreshOnOpen: true,
  refreshMinutes: 60,
  retentionDays: 30,
  maxPerFeed: 40,
  useRelay: true,
  useMirror: true,
  limitGW: true,
  proxyTemplate: '',
  lastUpdate: 0,
  summaryProvider: 'local',
  apiBaseUrl: '',
  apiModel: '',
  apiKey: '',
  onboarded: false,
};

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s as unknown as Settings;
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value });
  if (key === 'theme') { try { localStorage.setItem('nexus-theme', String(value)); } catch { /* */ } }
}

export function useSettings(): Settings {
  const rows = useLiveQuery(() => db.settings.toArray(), [], []);
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = r.value;
  return s as unknown as Settings;
}
