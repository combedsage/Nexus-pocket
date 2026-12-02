// Optionele LOKALE feed-relay. Draait alleen op je eigen computer (Vite dev-server of server/serve.mjs).
// Omzeilt CORS voor RSS-feeds die geen browser-toegang toestaan. Geen externe dienst, geen logging.
import { isIP } from 'node:net';

const MAX_BYTES = 6 * 1024 * 1024;
const PRIVATE = [/^localhost$/i, /\.local$/i, /^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^0\./, /^\[?::1\]?$/, /^\[?f[cd]/i];

function badTarget(u) {
  if (!/^https?:$/.test(u.protocol)) return 'Alleen http(s) toegestaan';
  const h = u.hostname;
  if (process.env.NEXUS_RELAY_ALLOW_PRIVATE === '1') return null; // alleen voor tests
  if (PRIVATE.some((r) => r.test(h))) return 'Interne adressen zijn geblokkeerd';
  if (isIP(h) === 6) return 'IPv6-literal niet toegestaan';
  return null;
}

/** Connect-compatibele middleware: GET /api/health en GET /api/feed?url=... */
export function relayMiddleware() {
  return async (req, res, next) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.endsWith('/api/health')) {
      res.setHeader('content-type', 'application/json');
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify({ ok: true, relay: 'nexus-local', version: 1 }));
      return;
    }
    if (!url.pathname.endsWith('/api/feed')) return next();
    const target = url.searchParams.get('url');
    let t;
    try { t = new URL(target); } catch { res.statusCode = 400; res.end('Ongeldige url'); return; }
    const bad = badTarget(t);
    if (bad) { res.statusCode = 400; res.end(bad); return; }
    const headers = {
      'user-agent': 'Mozilla/5.0 (compatible; NexusPocket/1.0; +local-reader)',
      accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5',
    };
    if (req.headers['x-if-none-match']) headers['if-none-match'] = req.headers['x-if-none-match'];
    if (req.headers['x-if-modified-since']) headers['if-modified-since'] = req.headers['x-if-modified-since'];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const r = await fetch(t, { headers, redirect: 'follow', signal: ctrl.signal });
      clearTimeout(timer);
      res.statusCode = r.status;
      res.setHeader('cache-control', 'no-store');
      res.setHeader('content-type', r.headers.get('content-type') || 'text/plain; charset=utf-8');
      for (const [k, v] of [['etag', 'x-etag'], ['last-modified', 'x-last-modified']]) {
        const val = r.headers.get(k);
        if (val) res.setHeader(v, val);
      }
      if (r.status === 304) { res.end(); return; }
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > MAX_BYTES) { res.statusCode = 413; res.end('Te groot'); return; }
      res.end(buf);
    } catch (e) {
      res.statusCode = 502;
      res.end('Relay-fout: ' + (e && e.name === 'AbortError' ? 'time-out' : String(e && e.message)));
    }
  };
}
