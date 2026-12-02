import { fetchText } from '../feeds/fetcher';

/**
 * Eenvoudige, lokale tekstextractie uit de originele webpagina (Readability-achtig).
 * Werkt alleen als de pagina via direct/relay/proxy bereikbaar is (CORS).
 */
export async function extractArticleText(url: string): Promise<string> {
  const { text: html } = await fetchText(url);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,noscript,nav,header,footer,aside,form,iframe,svg,figure,[role=navigation],[aria-hidden=true],.ad,.ads,.advert,.newsletter,.related,.share,.social,.comments').forEach((n) => n.remove());
  const candidates = Array.from(doc.querySelectorAll('article, [itemprop=articleBody], main, .article-body, .entry-content, .post-content, .story-body, #content, body'));
  let best: Element | null = null, bestScore = 0;
  for (const c of candidates) {
    const ps = Array.from(c.querySelectorAll('p')).map((p) => p.textContent?.trim() ?? '').filter((t) => t.length > 60);
    const score = ps.reduce((s, t) => s + t.length, 0);
    if (score > bestScore) { best = c; bestScore = score; }
  }
  if (!best) return '';
  const paras = Array.from(best.querySelectorAll('p, h2, h3, li'))
    .map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter((t) => t.length > 40 && !/cookie|subscribe|sign up|newsletter|advertisement|all rights reserved/i.test(t));
  return Array.from(new Set(paras)).join('\n\n').slice(0, 60000);
}
