import type { Summary, SummarySection } from '../db/types';
import { getSettings } from '../db/settings';
import { SECTION_TITLES, type SummaryInput, type SummaryProvider } from './types';

/**
 * OPTIONELE provider voor een OpenAI-compatibele chat-API (bv. een lokaal model op je eigen pc via
 * Ollama/LM Studio achter HTTPS, of een dienst naar keuze). Standaard UIT. Er wordt alleen iets
 * verstuurd als jij zelf een adres invult en deze provider kiest.
 */
export async function chatComplete(system: string, user: string): Promise<string> {
  const s = await getSettings();
  const base = s.apiBaseUrl.replace(/\/+$/, '');
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}) },
    body: JSON.stringify({ model: s.apiModel, temperature: 0.2, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error(`AI-API gaf HTTP ${r.status}`);
  const j = await r.json();
  return j.choices?.[0]?.message?.content ?? '';
}

const SYSTEM = `Je bent een nauwkeurige Nederlandstalige nieuwsredacteur. Vat het artikel samen in het Nederlands.
Gebruik UITSLUITEND informatie uit de aangeleverde tekst. Verzin niets. Als de tekst iets niet vermeldt, schrijf dan exact "Niet vermeld in de bron."
Antwoord als JSON: {"intro": "...", "what": "...", "why": "...", "next": "..."}`;

export const apiProvider: SummaryProvider = {
  id: 'api',
  label: 'AI via eigen API (optioneel)',
  isAI: true,
  async available() { const s = await getSettings(); return !!(s.apiBaseUrl && s.apiModel); },
  async summarize({ article, text }: SummaryInput): Promise<Summary> {
    const out = await chatComplete(SYSTEM, `Titel: ${article.title}\nBron: ${article.sourceName}\n\nTekst:\n${text.slice(0, 12000)}`);
    const json = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
    const sections: SummarySection[] = (['intro', 'what', 'why', 'next'] as const).map((k) => {
      const t = String(json[k] ?? '').trim();
      return { key: k, title: SECTION_TITLES[k], text: t || 'Niet vermeld in de bron.', found: !!t && !/niet vermeld/i.test(t) };
    });
    return {
      level: 'ai', provider: 'api', language: 'nl', generatedAt: Date.now(), sourceChars: text.length, sections,
      notes: ['AI-gegenereerd op basis van de beschikbare brontekst. AI kan fouten maken: controleer het originele artikel.'],
    };
  },
};
