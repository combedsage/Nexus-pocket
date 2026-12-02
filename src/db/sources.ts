import type { CategoryId, Source } from './types';

type Seed = [id: string, name: string, url: string, category: CategoryId, lang: string, site: string];

/**
 * Gratis, openbare RSS/Atom-bronnen. Of een bron in Safari bereikbaar is hangt af van CORS
 * (Access-Control-Allow-Origin) en van de herkomst van de app. De app test dit zelf op je toestel
 * (Instellingen → Bronnen → Test alle) en toont per bron: direct / via lokale relay / via proxy / geblokkeerd.
 */
const SEEDS: Seed[] = [
  // Space & Aerospace
  ['nasa-news', 'NASA', 'https://www.nasa.gov/news-release/feed/', 'space', 'en', 'nasa.gov'],
  ['esa', 'ESA Space News', 'https://www.esa.int/rssfeed/Our_Activities/Space_News', 'space', 'en', 'esa.int'],
  ['spacenews', 'SpaceNews', 'https://spacenews.com/feed/', 'space', 'en', 'spacenews.com'],
  ['space-com', 'Space.com', 'https://www.space.com/feeds/all', 'space', 'en', 'space.com'],
  ['universetoday', 'Universe Today', 'https://www.universetoday.com/feed/', 'space', 'en', 'universetoday.com'],
  ['nsf', 'NASASpaceflight', 'https://www.nasaspaceflight.com/feed/', 'space', 'en', 'nasaspaceflight.com'],
  ['reddit-space', 'r/space', 'https://www.reddit.com/r/space/top/.rss?t=day', 'space', 'en', 'reddit.com'],
  // Technology
  ['ars', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index', 'tech', 'en', 'arstechnica.com'],
  ['verge', 'The Verge', 'https://www.theverge.com/rss/index.xml', 'tech', 'en', 'theverge.com'],
  ['hn', 'Hacker News (front page)', 'https://hnrss.org/frontpage?points=150', 'tech', 'en', 'news.ycombinator.com'],
  ['tweakers', 'Tweakers', 'https://feeds.feedburner.com/tweakers/mixed', 'tech', 'nl', 'tweakers.net'],
  ['nos-tech', 'NOS Tech', 'https://feeds.nos.nl/nosnieuwstech', 'tech', 'nl', 'nos.nl'],
  ['github-blog', 'GitHub Blog', 'https://github.blog/feed/', 'tech', 'en', 'github.blog'],
  // World Intelligence
  ['bbc-world', 'BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'world', 'en', 'bbc.co.uk'],
  ['guardian-world', 'The Guardian World', 'https://www.theguardian.com/world/rss', 'world', 'en', 'theguardian.com'],
  ['aljazeera', 'Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml', 'world', 'en', 'aljazeera.com'],
  ['nos-buitenland', 'NOS Buitenland', 'https://feeds.nos.nl/nosnieuwsbuitenland', 'world', 'nl', 'nos.nl'],
  ['un-news', 'UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', 'world', 'en', 'news.un.org'],
  ['warontherocks', 'War on the Rocks', 'https://warontherocks.com/feed/', 'world', 'en', 'warontherocks.com'],
  // Wargaming & Miniature Painting
  ['goonhammer', 'Goonhammer', 'https://www.goonhammer.com/feed/', 'wargaming', 'en', 'goonhammer.com'],
  ['bols', 'Bell of Lost Souls', 'https://www.belloflostsouls.net/feed', 'wargaming', 'en', 'belloflostsouls.net'],
  ['spikeybits', 'Spikey Bits', 'https://spikeybits.com/feed', 'wargaming', 'en', 'spikeybits.com'],
  ['ontabletop', 'OnTableTop', 'https://www.ontabletop.com/feed/', 'wargaming', 'en', 'ontabletop.com'],
  ['reddit-minipainting', 'r/minipainting', 'https://www.reddit.com/r/minipainting/top/.rss?t=day', 'wargaming', 'en', 'reddit.com'],
  ['reddit-wh40k', 'r/Warhammer40k', 'https://www.reddit.com/r/Warhammer40k/top/.rss?t=day', 'wargaming', 'en', 'reddit.com'],
  // Gaming
  ['rps', 'Rock Paper Shotgun', 'https://www.rockpapershotgun.com/feed', 'gaming', 'en', 'rockpapershotgun.com'],
  ['eurogamer', 'Eurogamer', 'https://www.eurogamer.net/feed', 'gaming', 'en', 'eurogamer.net'],
  ['polygon', 'Polygon', 'https://www.polygon.com/rss/index.xml', 'gaming', 'en', 'polygon.com'],
  ['pcgamer', 'PC Gamer', 'https://www.pcgamer.com/rss/', 'gaming', 'en', 'pcgamer.com'],
  ['gamesindustry', 'GamesIndustry.biz', 'https://www.gamesindustry.biz/feed', 'gaming', 'en', 'gamesindustry.biz'],
  // Special Discoveries
  ['sciencedaily', 'ScienceDaily', 'https://www.sciencedaily.com/rss/top/science.xml', 'discoveries', 'en', 'sciencedaily.com'],
  ['phys-org', 'Phys.org', 'https://phys.org/rss-feed/', 'discoveries', 'en', 'phys.org'],
  ['quanta', 'Quanta Magazine', 'https://www.quantamagazine.org/feed/', 'discoveries', 'en', 'quantamagazine.org'],
  ['livescience', 'Live Science', 'https://www.livescience.com/feeds/all', 'discoveries', 'en', 'livescience.com'],
  ['atlasobscura', 'Atlas Obscura', 'https://www.atlasobscura.com/feeds/latest', 'discoveries', 'en', 'atlasobscura.com'],
  ['scientias', 'Scientias.nl', 'https://www.scientias.nl/feed/', 'discoveries', 'nl', 'scientias.nl'],
];

export const DEFAULT_SOURCES: Source[] = SEEDS.map(([id, name, url, category, lang, site]) => ({
  id, name, url, category, lang, site, enabled: true, isCustom: false, status: 'unknown',
}));
