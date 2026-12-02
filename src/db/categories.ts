import type { Category } from './types';

export const CATEGORIES: Category[] = [
  {
    id: 'space', name: 'Space & Aerospace', nameNl: 'Ruimtevaart', emoji: '🚀', color: '#6C8CFF', order: 1,
    keywords: ['nasa', 'esa', 'spacex', 'rocket', 'launch', 'orbit', 'satellite', 'astronaut', 'mars', 'moon', 'lunar', 'artemis', 'starship', 'iss', 'telescope', 'jwst', 'webb', 'hubble', 'asteroid', 'comet', 'galaxy', 'exoplanet', 'aerospace', 'blue origin', 'ula', 'falcon', 'spacecraft', 'raket', 'ruimtevaart', 'ruimte', 'maan', 'lancering', 'sterrenkunde', 'astronomy', 'cosmic', 'nebula', 'black hole', 'zwart gat'],
  },
  {
    id: 'tech', name: 'Technology', nameNl: 'Technologie', emoji: '💡', color: '#22C3A6', order: 2,
    keywords: ['ai', 'artificial intelligence', 'chip', 'semiconductor', 'apple', 'google', 'microsoft', 'iphone', 'android', 'software', 'startup', 'cyber', 'hack', 'security', 'linux', 'open source', 'robot', 'quantum', 'nvidia', 'amd', 'intel', 'smartphone', 'laptop', 'browser', 'llm', 'gpu', 'cloud', 'kunstmatige intelligentie', 'technologie', 'app', 'update'],
  },
  {
    id: 'world', name: 'World Intelligence', nameNl: 'Wereld', emoji: '🌍', color: '#E8A33D', order: 3,
    keywords: ['war', 'election', 'government', 'president', 'minister', 'military', 'nato', 'un ', 'united nations', 'sanctions', 'ukraine', 'russia', 'china', 'israel', 'gaza', 'eu ', 'european union', 'diplomat', 'treaty', 'conflict', 'ceasefire', 'refugee', 'parliament', 'oorlog', 'verkiezing', 'regering', 'kabinet', 'defensie', 'geopolitiek', 'summit', 'troops', 'missile'],
  },
  {
    id: 'wargaming', name: 'Wargaming & Miniature Painting', nameNl: 'Wargaming & Miniaturen', emoji: '🎨', color: '#C2410C', order: 4,
    keywords: ['warhammer', '40k', '40,000', 'age of sigmar', 'kill team', 'horus heresy', 'necromunda', 'blood bowl', 'old world', 'games workshop', 'miniature', 'miniatures', 'mini painting', 'paint', 'painting', 'citadel', 'army painter', 'contrast', 'wargame', 'wargaming', 'tabletop', 'battle report', 'codex', 'battletome', 'bolt action', 'infinity', 'malifaux', 'one page rules', 'terrain', 'kitbash', 'airbrush', 'miniaturen', 'schilderen', 'mantic', 'marvel crisis protocol', 'star wars legion', 'battletech'],
  },
  {
    id: 'gaming', name: 'Gaming', nameNl: 'Gaming', emoji: '🎮', color: '#B05CFF', order: 5,
    keywords: ['game', 'games', 'gaming', 'playstation', 'ps5', 'xbox', 'nintendo', 'switch 2', 'steam', 'pc gaming', 'rpg', 'shooter', 'dlc', 'patch', 'trailer', 'release date', 'esports', 'indie', 'studio', 'console', 'gameplay', 'review', 'early access', 'mmo'],
  },
  {
    id: 'discoveries', name: 'Special Discoveries', nameNl: 'Ontdekkingen', emoji: '🔬', color: '#E0457B', order: 6,
    keywords: ['discovery', 'discovered', 'scientists', 'researchers', 'study', 'fossil', 'archaeolog', 'ancient', 'species', 'dinosaur', 'evolution', 'physics', 'breakthrough', 'genome', 'dna', 'ocean', 'deep sea', 'unearthed', 'mystery', 'ontdekking', 'ontdekt', 'onderzoekers', 'wetenschappers', 'fossiel', 'archeolog', 'soort', 'experiment'],
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<Category['id'], Category>;
