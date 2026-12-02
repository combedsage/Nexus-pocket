import type { Article, Summary } from '../db/types';

export interface SummaryInput { article: Article; text: string; level: Summary['level'] }

/**
 * Uitbreidbaar contract voor samenvatters. Toekomstige providers (bv. een lokaal model via WebGPU,
 * of een optionele API) implementeren dezelfde interface en worden geregistreerd in ./index.ts.
 */
export interface SummaryProvider {
  id: string;
  label: string;
  isAI: boolean;
  available(): Promise<boolean>;
  summarize(input: SummaryInput): Promise<Summary>;
}

export const SECTION_TITLES = {
  intro: 'Introductie',
  what: 'Wat is er gebeurd?',
  why: 'Waarom is het belangrijk?',
  next: 'Wat kunnen we verwachten?',
} as const;

export const LEVEL_LABELS: Record<Summary['level'], { label: string; hint: string }> = {
  full: { label: 'Volledige artikelinformatie', hint: 'Gebaseerd op de volledige tekst die de feed meelevert.' },
  rss: { label: 'Alleen RSS-beschrijving', hint: 'De feed levert alleen een korte beschrijving; de samenvatting is daardoor beperkt.' },
  extracted: { label: 'Eenvoudige tekstextractie', hint: 'Tekst is lokaal uit de originele webpagina gehaald.' },
  ai: { label: 'AI-gegenereerde samenvatting', hint: 'Gemaakt door een AI-model dat jij zelf hebt gekoppeld. Controleer altijd de bron.' },
};
