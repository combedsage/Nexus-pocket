import { decodeEntities, firstImageInHtml, htmlToText } from '../lib/text';

export interface ParsedItem {
  guid?: string;
  title: string;
  link: string;
  descriptionHtml: string;
  contentHtml: string;
  imageUrl?: string;
  author?: string;
  publishedAt?: number;
}
export interface ParsedFeed { title: string; link?: string; kind: 'rss' | 'atom' | 'rdf'; items: ParsedItem[] }

const local = (el: Element) => (el.localName || el.nodeName).toLowerCase().replace(/^.*:/, '');
const qname = (el: Element) => el.nodeName.toLowerCase();

function kids(el: Element, name: string): Element[] {
  const n = name.toLowerCase();
  return Array.from(el.children).filter((c) => (n.includes(':') ? qname(c) === n : local(c) === n && !qname(c).includes(':')) || qname(c) === n);
}
function kidsAnyNs(el: Element, name: string): Element[] {
  return Array.from(el.children).filter((c) => local(c) === name.toLowerCase());
}
function text(el: Element | undefined): string { return (el?.textContent ?? '').trim(); }

function parseDate(s: string): number | undefined {
  if (!s) return undefined;
  let t = Date.parse(s);
  if (Number.isNaN(t)) t = Date.parse(s.replace(/\s(\w{3,4}|[+-]\d{4})$/, (m) => (m.trim() === 'CEST' ? ' +0200' : m.trim() === 'CET' ? ' +0100' : m)));
  if (Number.isNaN(t)) return undefined;
  return t;
}

function mediaImage(item: Element): string | undefined {
  const cands: { url: string; w: number }[] = [];
  const visit = (el: Element) => {
    for (const c of Array.from(el.children)) {
      const n = local(c);
      if (n === 'group') visit(c);
      if ((n === 'content' && qname(c).startsWith('media')) || n === 'thumbnail') {
        const url = c.getAttribute('url');
        const medium = c.getAttribute('medium') || '';
        const type = c.getAttribute('type') || '';
        if (url && (n === 'thumbnail' || medium === 'image' || type.startsWith('image') || /\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(url))) {
          cands.push({ url, w: Number(c.getAttribute('width') || (n === 'thumbnail' ? 1 : 2)) });
        }
      }
    }
  };
  visit(item);
  for (const enc of kids(item, 'enclosure')) {
    const url = enc.getAttribute('url');
    if (url && (enc.getAttribute('type') || '').startsWith('image')) cands.push({ url, w: 3 });
  }
  const it = kidsAnyNs(item, 'image')[0];
  const itUrl = it?.getAttribute('href') || text(kids(it ?? item, 'url')[0]);
  if (it && itUrl) cands.push({ url: itUrl, w: 1 });
  cands.sort((a, b) => b.w - a.w);
  return cands[0]?.url;
}

export function parseFeed(xml: string): ParsedFeed {
  const cleaned = xml.replace(/^﻿/, '').trimStart();
  let doc = new DOMParser().parseFromString(cleaned, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    // Veel feeds bevatten kleine XML-fouten (bv. losse &). Probeer te repareren.
    const fixed = cleaned.replace(/&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
    doc = new DOMParser().parseFromString(fixed, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Geen geldige RSS/Atom (XML-fout)');
  }
  const root = doc.documentElement;
  const rootName = local(root);

  if (rootName === 'feed') {
    const items = kidsAnyNs(root, 'entry').map((e): ParsedItem => {
      const links = kidsAnyNs(e, 'link');
      const alt = links.find((l) => !l.getAttribute('rel') || l.getAttribute('rel') === 'alternate') ?? links[0];
      const content = kidsAnyNs(e, 'content')[0];
      const summary = kidsAnyNs(e, 'summary')[0];
      const contentHtml = content ? (content.getAttribute('type') === 'xhtml' ? content.innerHTML : text(content)) : '';
      const descriptionHtml = summary ? text(summary) : '';
      const enclosureImg = links.find((l) => l.getAttribute('rel') === 'enclosure' && (l.getAttribute('type') || '').startsWith('image'))?.getAttribute('href') ?? undefined;
      return {
        guid: text(kidsAnyNs(e, 'id')[0]) || undefined,
        title: decodeEntities(text(kidsAnyNs(e, 'title')[0])),
        link: alt?.getAttribute('href') ?? '',
        descriptionHtml,
        contentHtml,
        imageUrl: mediaImage(e) || enclosureImg || firstImageInHtml(contentHtml) || firstImageInHtml(descriptionHtml),
        author: text(kidsAnyNs(kidsAnyNs(e, 'author')[0] ?? e, 'name')[0]) || undefined,
        publishedAt: parseDate(text(kidsAnyNs(e, 'published')[0]) || text(kidsAnyNs(e, 'updated')[0])),
      };
    });
    return { title: text(kidsAnyNs(root, 'title')[0]), kind: 'atom', items };
  }

  const channel = kidsAnyNs(root, 'channel')[0];
  if (!channel) throw new Error('Onbekend feedformaat');
  const itemEls = rootName === 'rdf' ? kidsAnyNs(root, 'item') : kidsAnyNs(channel, 'item');
  const items = itemEls.map((it): ParsedItem => {
    const descriptionHtml = text(kids(it, 'description')[0]);
    const contentHtml = text(kids(it, 'content:encoded')[0] ?? kidsAnyNs(it, 'encoded')[0]);
    const link = text(kids(it, 'link')[0]) || kids(it, 'link')[0]?.getAttribute('href') || it.getAttribute('rdf:about') || '';
    const guidEl = kids(it, 'guid')[0];
    const guid = text(guidEl);
    return {
      guid: guid || undefined,
      title: decodeEntities(htmlToText(text(kids(it, 'title')[0]))),
      link: link || (guidEl?.getAttribute('isPermaLink') !== 'false' && guid.startsWith('http') ? guid : ''),
      descriptionHtml,
      contentHtml,
      imageUrl: mediaImage(it) || firstImageInHtml(contentHtml) || firstImageInHtml(descriptionHtml),
      author: text(kids(it, 'dc:creator')[0] ?? kids(it, 'author')[0]) || undefined,
      publishedAt: parseDate(text(kids(it, 'pubDate')[0]) || text(kids(it, 'dc:date')[0]) || text(kidsAnyNs(it, 'date')[0])),
    };
  });
  return { title: text(kids(channel, 'title')[0]), link: text(kids(channel, 'link')[0]), kind: rootName === 'rdf' ? 'rdf' : 'rss', items };
}
