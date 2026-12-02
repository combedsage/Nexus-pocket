import { db } from '../db/db';

const TABLES = ['articles', 'sources', 'categories', 'topics', 'briefings', 'history', 'settings'] as const;

export async function exportDatabase(opts: { includeArticles: boolean }): Promise<Blob> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) {
    if (t === 'articles' && !opts.includeArticles) {
      data[t] = await db.articles.filter((a) => a.isFavorite === 1 || !!a.readAt).toArray();
    } else data[t] = await db.table(t).toArray();
  }
  // API-sleutel nooit in een back-upbestand
  data.settings = (data.settings as { key: string }[]).filter((s) => s.key !== 'apiKey');
  const payload = { app: 'nexus-pocket', format: 1, exportedAt: new Date().toISOString(), data };
  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function downloadBackup(includeArticles: boolean) {
  const blob = await exportDatabase({ includeArticles });
  const name = `nexus-pocket-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  // iOS: deelvenster laat opslaan in Bestanden/iCloud Drive toe
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function importDatabase(file: File, mode: 'merge' | 'replace'): Promise<Record<string, number>> {
  const json = JSON.parse(await file.text());
  if (json?.app !== 'nexus-pocket' || !json.data) throw new Error('Dit is geen NEXUS POCKET-back-up.');
  const counts: Record<string, number> = {};
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = (json.data[t] ?? []) as unknown[];
      if (mode === 'replace') await db.table(t).clear();
      if (rows.length) await db.table(t).bulkPut(rows);
      counts[t] = rows.length;
    }
  });
  return counts;
}

export async function wipeAll() {
  await db.delete();
  try { localStorage.clear(); } catch { /* */ }
  for (const k of await caches.keys()) if (k.startsWith('nexus-images')) await caches.delete(k);
}
