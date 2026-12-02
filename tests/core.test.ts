import { describe, expect, it } from 'vitest';
import { parseFeed } from '../src/feeds/parser';
import { detectCategory, matchTopics } from '../src/feeds/categorize';
import { canonicalUrl, fingerprint, htmlToText, jaccard, splitSentences } from '../src/lib/text';
import { localSummarize } from '../src/summary/local';
import { toArticle } from '../src/feeds/engine';
import type { Article, Source } from '../src/db/types';

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel><title>Test Feed</title><link>https://ex.com</link>
<item><title>SpaceX launches Starship &amp; lands booster</title><link>https://ex.com/a?utm_source=rss</link>
<guid isPermaLink="false">a1</guid><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><dc:creator>Jane</dc:creator>
<description><![CDATA[<p>Short <b>teaser</b>.</p>]]></description>
<content:encoded><![CDATA[<p>SpaceX launched Starship on Tuesday. <img src="https://img.ex.com/big.jpg" width="800"></p><p>The flight is important because it proves rapid reuse. NASA will use Starship for Artemis.</p>]]></content:encoded>
<media:content url="https://img.ex.com/media.jpg" medium="image" width="1200"/></item>
<item><title>No link item</title></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Atom T</title>
<entry><title>New fossil species discovered</title><link rel="alternate" href="https://at.com/x"/><id>tag:x</id>
<published>2026-11-30T08:00:00Z</published><summary type="html">&lt;p&gt;Researchers found a fossil.&lt;/p&gt;</summary><author><name>Bob</name></author></entry></feed>`;

describe('parser', () => {
  it('parses RSS 2.0 with namespaces', () => {
    const f = parseFeed(RSS);
    expect(f.kind).toBe('rss');
    expect(f.items[0].title).toBe('SpaceX launches Starship & lands booster');
    expect(f.items[0].imageUrl).toBe('https://img.ex.com/media.jpg');
    expect(f.items[0].author).toBe('Jane');
    expect(f.items[0].publishedAt).toBe(Date.parse('2026-12-01T10:00:00Z'));
    expect(f.items[0].contentHtml).toContain('rapid reuse');
  });
  it('parses Atom', () => {
    const f = parseFeed(ATOM);
    expect(f.kind).toBe('atom');
    expect(f.items[0].link).toBe('https://at.com/x');
    expect(htmlToText(f.items[0].descriptionHtml)).toBe('Researchers found a fossil.');
    expect(f.items[0].author).toBe('Bob');
  });
  it('repairs bare ampersands', () => {
    const f = parseFeed('<rss><channel><title>A & B</title><item><title>X & Y</title><link>https://e.com/1</link></item></channel></rss>');
    expect(f.items[0].title).toBe('X & Y');
  });
  it('rejects non-feeds', () => { expect(() => parseFeed('<html><body>hi</body></html>')).toThrow(); });
});

describe('text', () => {
  it('canonicalizes urls', () => {
    expect(canonicalUrl('http://www.ex.com/a/?utm_source=x&id=2#top')).toBe('https://ex.com/a?id=2');
  });
  it('detects near-duplicate titles', () => {
    const a = fingerprint('SpaceX launches Starship on fifth test flight');
    const b = fingerprint('Starship launches on fifth test flight, SpaceX says');
    expect(jaccard(a, b)).toBeGreaterThanOrEqual(0.75);
  });
  it('splits sentences', () => {
    expect(splitSentences('NASA launched a probe today. It will reach Mars in 2027! Great news for science.').length).toBe(3);
  });
});

describe('categorize', () => {
  it('keeps source category unless strongly different', () => {
    expect(detectCategory('tech', 'New iPhone chip benchmark', 'Apple chip')).toBe('tech');
    expect(detectCategory('tech', 'NASA and SpaceX launch Artemis rocket to the Moon', 'The rocket launch from orbit with astronaut crew to lunar orbit')).toBe('space');
  });
  it('matches topics by keyword', () => {
    const topics = [{ id: 't1', name: '40K', keywords: ['40k', 'space marine'], createdAt: 0 }, { id: 't2', name: 'AoS', keywords: ['age of sigmar'], createdAt: 0 }];
    expect(matchTopics(topics, 'New Space Marine kit revealed', '')).toEqual(['t1']);
  });
});

describe('engine + summary', () => {
  const src: Source = { id: 's', name: 'Src', url: 'https://ex.com/feed', category: 'tech', lang: 'en', enabled: true, isCustom: false, status: 'ok' };
  it('builds articles and summarizes without inventing', () => {
    const f = parseFeed(RSS);
    const a = toArticle(src, f.items[0], Date.now()) as Article;
    expect(a.category).toBe('space');
    expect(a.originalCategory).toBe('tech');
    expect(toArticle(src, f.items[1], Date.now())).toBeNull();
    const s = localSummarize({ article: a, text: a.content, level: 'rss' });
    const all = s.sections.filter((x) => x.found).map((x) => x.text).join(' ');
    // elke gevonden sectie-tekst komt letterlijk uit de bron
    for (const sec of s.sections.filter((x) => x.found)) for (const sent of splitSentences(sec.text)) expect(a.content).toContain(sent.replace(/…$/, ''));
    expect(all).toContain('important because');
    expect(s.sections.find((x) => x.key === 'next')!.text).toContain('will use Starship');
    expect(s.notes.some((n) => n.includes('vertaalt niet'))).toBe(true);
  });
  it('marks missing info explicitly', () => {
    const a = { title: 'X', lang: 'nl' } as Article;
    const s = localSummarize({ article: a, text: 'Een korte zin zonder veel inhoud hier.', level: 'rss' });
    expect(s.sections.find((x) => x.key === 'why')!.found).toBe(false);
    expect(s.sections.find((x) => x.key === 'why')!.text).toMatch(/geen informatie/);
  });
});

describe('sources.json', () => {
  it('has unique ids and valid urls for all six categories', async () => {
    const list = (await import('../src/db/sources.json')).default as { id: string; url: string; category: string }[];
    expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
    list.forEach((s) => expect(() => new URL(s.url)).not.toThrow());
    expect(new Set(list.map((s) => s.category)).size).toBe(6);
  });
});

describe('wargaming', () => {
  it('recognises Bolt Action and Games Workshop', async () => {
    const { isGamesWorkshop } = await import('../src/db/categories');
    expect(detectCategory('tech', 'Bolt Action: new Konflikt 47 releases from Warlord Games', 'WW2 28mm miniatures')).toBe('wargaming');
    expect(isGamesWorkshop('New Space Marine codex for Warhammer 40K')).toBe(true);
    expect(isGamesWorkshop('Bolt Action US Airborne painting guide')).toBe(false);
  });
});
