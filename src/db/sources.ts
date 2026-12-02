import type { CategoryId, Source } from './types';
import SEEDS from './sources.json';

/**
 * Gratis, openbare RSS/Atom-bronnen (lijst in sources.json; die wordt ook gebruikt door de
 * GitHub-feedspiegel in scripts/mirror-feeds.mjs). Bereikbaarheid wordt in de app per bron getest.
 */
export const DEFAULT_SOURCES: Source[] = (SEEDS as { id: string; name: string; url: string; category: string; lang: string; site: string }[]).map((s) => ({
  ...s, category: s.category as CategoryId, enabled: true, isCustom: false, status: 'unknown',
}));
