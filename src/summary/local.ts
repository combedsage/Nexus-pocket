import type { Summary, SummarySection } from '../db/types';
import { splitSentences, tokenize, truncate } from '../lib/text';
import { SECTION_TITLES, type SummaryInput, type SummaryProvider } from './types';

// Signaalwoorden (EN + NL) om zinnen aan secties toe te wijzen. Er wordt NIETS bedacht:
// elke zin in de samenvatting komt letterlijk uit de brontekst.
const WHY = /\b(because|important|significant|signific|first[- ]ever|first time|record|major|crucial|critical|could mean|means that|impact|threat|risk|milestone|breakthrough|unprecedented|key to|allows?|enables?|omdat|belangrijk|aanzienlijk|voor het eerst|record|cruciaal|gevolgen|impact|dreiging|risico|mijlpaal|doorbraak|betekent|waardoor)\b/i;
const NEXT = /\b(will|expected|plans?|planned|scheduled|next (week|month|year)|later this|upcoming|aims? to|intends?|proposed|future|could|by 20\d\d|in 20\d\d|set to|due to|zal|zullen|verwacht|gepland|plannen|volgende (week|maand|jaar)|later dit|binnenkort|wil|moet nog|toekomst)\b/i;

function scoreSentences(sentences: string[], title: string) {
  const freq = new Map<string, number>();
  sentences.forEach((s) => tokenize(s).forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1)));
  const titleWords = new Set(tokenize(title));
  return sentences.map((s, i) => {
    const words = tokenize(s);
    if (!words.length) return 0;
    const tf = words.reduce((sum, w) => sum + (freq.get(w) ?? 0), 0) / words.length;
    const tw = words.filter((w) => titleWords.has(w)).length * 1.5;
    const pos = i < 3 ? 2 - i * 0.5 : 0;
    const len = s.length > 320 ? -1 : 0;
    return tf + tw + pos + len;
  });
}

export function localSummarize({ article, text, level }: SummaryInput): Summary {
  const notes: string[] = [];
  const sentences = Array.from(new Set(splitSentences(text))).filter((s) => !/^(read more|lees meer|continue reading|the post .* appeared first|click here|subscribe)/i.test(s));
  const scores = scoreSentences(sentences, article.title);
  const used = new Set<number>();
  const pick = (pred: (s: string, i: number) => boolean, max: number) => {
    const idx = sentences.map((s, i) => [s, i] as const).filter(([s, i]) => !used.has(i) && pred(s, i)).sort((a, b) => scores[b[1]] - scores[a[1]]).slice(0, max).map(([, i]) => i).sort((a, b) => a - b);
    idx.forEach((i) => used.add(i));
    return idx.map((i) => truncate(sentences[i], 400)).join(' ');
  };

  const intro = sentences.length ? pick((_, i) => i === 0, 1) : truncate(text.trim(), 300);
  // Eerst de specifieke secties (waarom / verwachting), daarna de kern uit de overige zinnen.
  const why = pick((s) => WHY.test(s), 2);
  const next = pick((s) => NEXT.test(s), 2);
  const what = pick(() => true, level === 'rss' ? 2 : 3);

  const missing = 'De beschikbare brontekst bevat hierover geen informatie.';
  const sections: SummarySection[] = [
    { key: 'intro', title: SECTION_TITLES.intro, text: intro || article.title, found: !!intro },
    { key: 'what', title: SECTION_TITLES.what, text: what || missing, found: !!what },
    { key: 'why', title: SECTION_TITLES.why, text: why || missing, found: !!why },
    { key: 'next', title: SECTION_TITLES.next, text: next || missing, found: !!next },
  ];
  if (article.lang !== 'nl') notes.push('De bron is niet Nederlandstalig. De lokale samenvatter vertaalt niet: de zinnen staan in de originele taal, de structuur is Nederlands. Koppel optioneel een AI-provider voor een Nederlandse tekst.');
  if (level === 'rss') notes.push('De feed levert alleen een korte beschrijving. Gebruik "Haal originele tekst op" voor een vollediger beeld.');
  if (sentences.length < 3) notes.push('Weinig brontekst beschikbaar; secties zonder informatie zijn als zodanig gemarkeerd.');
  notes.push('Extractieve samenvatting: alle zinnen komen letterlijk uit de bron, er is niets toegevoegd.');

  return { level, provider: 'local-extractive', language: article.lang, generatedAt: Date.now(), sourceChars: text.length, sections, notes };
}

export const localProvider: SummaryProvider = {
  id: 'local',
  label: 'Lokaal (extractief, geen AI)',
  isAI: false,
  available: async () => true,
  summarize: async (input) => localSummarize(input),
};
