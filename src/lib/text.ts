/** Tekst- en vergelijkingshulpen. Alles lokaal, geen externe diensten. */

export function decodeEntities(s: string): string {
  if (!s || !s.includes('&')) return s;
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${s}`, 'text/html');
  return doc.body.textContent ?? s;
}

/** Zet HTML om naar platte tekst met alinea's (\n\n). Voert geen scripts uit en injecteert niets. */
export function htmlToText(html: string): string {
  if (!html) return '';
  if (!/[<&]/.test(html)) return html.replace(/\s+/g, ' ').trim();
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html');
  doc.querySelectorAll('script,style,noscript,iframe,svg,figure figcaption,form,button').forEach((n) => n.remove());
  const blocks = doc.body.querySelectorAll('p,h1,h2,h3,h4,li,blockquote,br,div');
  blocks.forEach((b) => {
    if (b.tagName === 'BR') b.replaceWith('\n');
    else b.append('\n\n');
  });
  return (doc.body.textContent ?? '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function firstImageInHtml(html: string): string | undefined {
  if (!html || !html.includes('<img')) return undefined;
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html');
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    const w = Number(img.getAttribute('width') || 0);
    if (src.startsWith('http') && !(w > 0 && w < 60) && !/feedburner|pixel|tracking|1x1|gravatar|emoji/i.test(src)) return src;
  }
  return undefined;
}

const SENT_RE = /(?<=[.!?…])["'”’)\]]*\s+(?=[A-Z0-9"'“‘(À-ɏ])/u;
export function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((para) => para.split(SENT_RE))
    .map((s) => s.trim())
    .filter((s) => s.length > 18 && /[a-zA-ZÀ-ɏ]/.test(s));
}

export const STOPWORDS = new Set((
  'a an the and or but if then of to in on at by for with from as is are was were be been being it its this that these those ' +
  'he she they we you i his her their our your not no so than too very can could will would should may might must has have had do does did ' +
  'about after again also all any because before between both during each few further here how into just more most new now only other out over ' +
  'own same some such through under until up when where which while who whom why says said one two over get got us them its it\'s ' +
  'de het een en of maar als dan van naar in op aan door voor met uit is zijn was waren wordt worden werd dat die dit deze er niet geen ' +
  'ook nog al wel zo om te bij tot over na onder tegen hij zij ze we wij jij je u ik hun haar ons hem wat wie waar hoe waarom heeft hebben had kan kunnen zal zou moet meer'
).split(/\s+/));

export function tokenize(s: string): string[] {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** Genormaliseerde titel voor detectie van dubbele artikelen. */
export function fingerprint(title: string): string {
  return Array.from(new Set(tokenize(title))).sort().slice(0, 12).join(' ');
}

export function jaccard(a: string, b: string): number {
  const A = new Set(a.split(' ').filter(Boolean));
  const B = new Set(b.split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((x) => { if (B.has(x)) inter++; });
  return inter / (A.size + B.size - inter);
}

/** Canonieke URL: zonder tracking-parameters en fragment. */
export function canonicalUrl(u: string): string {
  try {
    const url = new URL(u.trim());
    url.hash = '';
    [...url.searchParams.keys()].forEach((k) => { if (/^(utm_|fbclid|gclid|mc_|ref$|cmpid|ocid|at_)/i.test(k)) url.searchParams.delete(k); });
    url.hostname = url.hostname.replace(/^www\./, '');
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    let s = url.toString();
    if (s.endsWith('/')) s = s.slice(0, -1);
    return s.replace(/^http:/, 'https:');
  } catch { return u.trim(); }
}

/** Snelle, stabiele hash (cyrb53) → id. */
export function hashId(str: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…';
}
