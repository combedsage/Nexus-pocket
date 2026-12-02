// Feedspiegel: haalt alle standaardfeeds op (in GitHub Actions) en schrijft ze naar dist/feeds/,
// zodat de app ze vanaf zijn eigen adres kan lezen (geen CORS-probleem). Bevat geen gebruikersgegevens.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const sources = JSON.parse(readFileSync(new URL('../src/db/sources.json', import.meta.url), 'utf8'));
const extra = existsSync(new URL('../mirror-extra.json', import.meta.url))
  ? JSON.parse(readFileSync(new URL('../mirror-extra.json', import.meta.url), 'utf8')) : [];
const out = new URL('../dist/feeds/', import.meta.url);
mkdirSync(out, { recursive: true });

const UA = 'Mozilla/5.0 (compatible; NexusPocketMirror/1.0; +https://github.com/combedsage/Nexus-pocket)';
const looksLikeFeed = (t) => /<(rss|feed|rdf:RDF)[\s>]/i.test(t.slice(0, 3000));

async function grab(src) {
  const file = createHash('sha1').update(src.url).digest('hex').slice(0, 16) + '.xml';
  const t0 = Date.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const r = await fetch(src.url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5' }, redirect: 'follow', signal: ctrl.signal });
    clearTimeout(timer);
    const text = await r.text();
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (!looksLikeFeed(text)) throw new Error('Geen RSS/Atom ontvangen');
    writeFileSync(new URL(file, out), text);
    return { id: src.id, url: src.url, file, ok: true, bytes: text.length, ms: Date.now() - t0 };
  } catch (e) {
    return { id: src.id, url: src.url, ok: false, error: e.name === 'AbortError' ? 'time-out' : String(e.message || e) };
  }
}

const all = [...sources, ...extra];
const results = [];
const queue = [...all];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) results.push(await grab(queue.shift())); }));
writeFileSync(new URL('index.json', out), JSON.stringify({ generatedAt: new Date().toISOString(), feeds: results }, null, 1));
const ok = results.filter((r) => r.ok).length;
console.log(`Feedspiegel: ${ok}/${all.length} feeds opgehaald`);
for (const r of results.filter((r) => !r.ok)) console.log(`  ✗ ${r.id}: ${r.error}`);
