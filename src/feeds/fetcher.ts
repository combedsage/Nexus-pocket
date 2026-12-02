import type { FetchVia } from '../db/types';
import { getSettings } from '../db/settings';

export class FetchError extends Error {
  constructor(message: string, public kind: 'blocked' | 'http' | 'timeout' | 'offline', public status?: number) { super(message); }
}

let relayState: { ok: boolean; checkedAt: number } | null = null;

/** Detecteert de optionele lokale relay (alleen aanwezig bij `npm run dev` / `serve:https` op je pc). */
export async function relayAvailable(force = false): Promise<boolean> {
  if (!force && relayState && Date.now() - relayState.checkedAt < 5 * 60_000) return relayState.ok;
  try {
    const r = await withTimeout(fetch('./api/health', { cache: 'no-store' }), 2500);
    const j = r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
    relayState = { ok: !!j?.ok && j.relay === 'nexus-local', checkedAt: Date.now() };
  } catch { relayState = { ok: false, checkedAt: Date.now() }; }
  return relayState.ok;
}

function withTimeout<T>(p: Promise<T>, ms: number, ctrl?: AbortController): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { ctrl?.abort(); reject(new FetchError('Time-out', 'timeout')); }, ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export interface FetchResult { text: string; via: FetchVia; notModified?: boolean; etag?: string; lastModified?: string }

async function attempt(url: string, via: FetchVia, opts: { proxyTemplate: string; etag?: string; lastModified?: string }): Promise<FetchResult> {
  const ctrl = new AbortController();
  let target = url;
  const headers: Record<string, string> = {};
  if (via === 'relay') {
    target = './api/feed?url=' + encodeURIComponent(url);
    if (opts.etag) headers['x-if-none-match'] = opts.etag;
    if (opts.lastModified) headers['x-if-modified-since'] = opts.lastModified;
  }
  if (via === 'proxy') target = opts.proxyTemplate.replace('{url}', encodeURIComponent(url));
  let res: Response;
  try {
    // Direct: geen extra headers, zodat er geen CORS-preflight nodig is.
    res = await withTimeout(fetch(target, { signal: ctrl.signal, headers, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' }), 15000, ctrl);
  } catch (e) {
    if (e instanceof FetchError) throw e;
    if (!navigator.onLine) throw new FetchError('Geen internetverbinding', 'offline');
    throw new FetchError(via === 'direct' ? 'Browser blokkeert toegang (CORS) of netwerkfout' : `Niet bereikbaar via ${via}`, 'blocked');
  }
  if (res.status === 304) return { text: '', via, notModified: true, etag: opts.etag, lastModified: opts.lastModified };
  if (!res.ok) throw new FetchError(`HTTP ${res.status}`, 'http', res.status);
  return { text: await res.text(), via, etag: res.headers.get('x-etag') ?? undefined, lastModified: res.headers.get('x-last-modified') ?? undefined };
}

/**
 * Haalt een URL op. Volgorde: voorkeursroute van de bron → direct → lokale relay → eigen proxy.
 * Er is GEEN verplichte externe proxy; relay en proxy zijn optioneel.
 */
export async function fetchText(url: string, prefer?: FetchVia, cond?: { etag?: string; lastModified?: string }): Promise<FetchResult> {
  const s = await getSettings();
  const routes: FetchVia[] = ['direct'];
  if (s.useRelay && (await relayAvailable())) routes.push('relay');
  if (s.proxyTemplate.includes('{url}')) routes.push('proxy');
  if (prefer && routes.includes(prefer)) routes.sort((a, b) => (a === prefer ? -1 : b === prefer ? 1 : 0));
  let last: unknown;
  for (const via of routes) {
    try { return await attempt(url, via, { proxyTemplate: s.proxyTemplate, ...(via === 'relay' ? cond : {}) }); }
    catch (e) {
      last = e;
      if (e instanceof FetchError && e.kind === 'offline') throw e;
    }
  }
  throw last instanceof Error ? last : new FetchError('Onbekende fout', 'blocked');
}
