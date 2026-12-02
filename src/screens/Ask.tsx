import { useRef, useState } from 'react';
import { searchArticles, categoryName, type SearchHit } from '../lib/search';
import { useSettings } from '../db/settings';
import { chatComplete } from '../summary/api';
import { timeAgo } from '../lib/format';
import { useApp } from '../components/context';
import { ScreenHeader } from '../components/ui';
import { IconSend, IconSpark } from '../components/Icons';

interface Turn { q: string; hits: SearchHit[]; intro: string; ai?: string; aiError?: string; loadingAi?: boolean }

const EXAMPLES = ['Wat is er vandaag gebeurd in de ruimtevaart?', 'Nieuws over Warhammer deze week', 'AI', 'Oekraïne', 'Nieuwe ontdekkingen vandaag'];

export function Ask() {
  const { openArticle } = useApp();
  const s = useSettings();
  const [q, setQ] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const bottom = useRef<HTMLDivElement>(null);
  const aiReady = !!(s.apiBaseUrl && s.apiModel);

  const ask = async (question: string) => {
    if (!question.trim()) return;
    setQ('');
    const r = await searchArticles(question);
    const scope = [r.category && `in ${categoryName(r.category)}`, r.days && (r.days === 1 ? 'van vandaag' : `van de laatste ${r.days} dagen`)].filter(Boolean).join(' ');
    const intro = r.hits.length
      ? `Ik vond ${r.hits.length} relevante artikel${r.hits.length === 1 ? '' : 'en'} in je lokale bibliotheek${scope ? ' ' + scope : ''}${r.terms.length ? ` voor "${r.terms.join(' ')}"` : ''}. De fragmenten hieronder komen letterlijk uit de artikelen.`
      : `Ik vond geen artikelen in je lokale bibliotheek${scope ? ' ' + scope : ''} die hierover gaan. NEXUS zoekt alleen in opgeslagen artikelen en verzint geen antwoorden.`;
    setTurns((t) => [...t, { q: question, hits: r.hits, intro }]);
    setTimeout(() => bottom.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const askAi = async (i: number) => {
    const turn = turns[i];
    setTurns((t) => t.map((x, j) => (j === i ? { ...x, loadingAi: true } : x)));
    const context = turn.hits.slice(0, 6).map((h, n) => `[${n + 1}] ${h.article.title} (${h.article.sourceName})\n${(h.article.extractedText || h.article.content || h.article.description).slice(0, 1800)}`).join('\n\n');
    try {
      const ai = await chatComplete('Beantwoord de vraag in het Nederlands, uitsluitend op basis van de genummerde artikelen. Verwijs met [n]. Staat het antwoord er niet in, zeg dat dan eerlijk. Verzin niets.', `Vraag: ${turn.q}\n\nArtikelen:\n${context}`);
      setTurns((t) => t.map((x, j) => (j === i ? { ...x, ai, loadingAi: false } : x)));
    } catch (e) {
      setTurns((t) => t.map((x, j) => (j === i ? { ...x, aiError: e instanceof Error ? e.message : String(e), loadingAi: false } : x)));
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <ScreenHeader kicker="Lokaal zoeken in je nieuws" title="Ask NEXUS" />
      <div className="flex-1 px-4">
        {!turns.length && (
          <div className="rounded-3xl bg-card p-5 ring-1 ring-line/60">
            <IconSpark className="text-accent" width={28} height={28} />
            <p className="mt-3 text-[15px] leading-relaxed">Stel een vraag over je opgeslagen nieuws. NEXUS doorzoekt alle artikelen op je toestel en toont de relevantste fragmenten, met bron en link.</p>
            <p className="mt-2 text-[13px] text-muted">{aiReady ? 'Je hebt een AI-provider gekoppeld: je kunt een antwoord laten formuleren op basis van de gevonden artikelen.' : 'Standaard zonder AI: alles blijft op je toestel. Een AI-provider kun je optioneel koppelen in Instellingen.'}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {EXAMPLES.map((e) => <button key={e} onClick={() => ask(e)} className="press rounded-full bg-paper px-3 py-1.5 text-[13px] ring-1 ring-line">{e}</button>)}
            </div>
          </div>
        )}
        <div className="space-y-6">
          {turns.map((t, i) => (
            <div key={i} className="animate-rise">
              <div className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-accent px-4 py-2.5 text-white">{t.q}</div>
              <div className="mt-3 rounded-3xl rounded-bl-md bg-card p-4 ring-1 ring-line/60">
                <p className="text-[15px] leading-relaxed">{t.intro}</p>
                {t.ai && <div className="mt-3 whitespace-pre-wrap rounded-2xl bg-fuchsia-500/10 p-3 text-[15px] leading-relaxed"><div className="kicker mb-1 text-fuchsia-600 dark:text-fuchsia-300">AI-antwoord · controleer de bronnen</div>{t.ai}</div>}
                {t.aiError && <p className="mt-2 text-[13px] text-red-500">AI niet bereikbaar: {t.aiError}</p>}
                <ol className="mt-3 space-y-3">
                  {t.hits.map((h, n) => (
                    <li key={h.article.id}>
                      <button onClick={() => openArticle(h.article.id)} className="press w-full rounded-2xl bg-paper p-3 text-left ring-1 ring-line">
                        <div className="text-[12px] text-muted">[{n + 1}] {h.article.sourceName} · {timeAgo(h.article.publishedAt)}</div>
                        <div className="headline mt-0.5 text-[16px] leading-snug">{h.article.title}</div>
                        {h.snippets.filter(Boolean).map((sn, k) => <p key={k} className="mt-1 line-clamp-3 text-[13.5px] text-muted">“{sn}”</p>)}
                      </button>
                    </li>
                  ))}
                </ol>
                {aiReady && t.hits.length > 0 && !t.ai && (
                  <button onClick={() => askAi(i)} disabled={t.loadingAi} className="press mt-3 rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium ring-1 ring-line">{t.loadingAi ? 'AI denkt na…' : 'Formuleer antwoord met AI'}</button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div ref={bottom} className="h-28" />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="glass fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+58px)] z-20 border-t border-line/60 px-3 py-2.5">
        <div className="mx-auto flex max-w-xl items-center gap-2 rounded-full bg-card py-1.5 pl-4 pr-1.5 ring-1 ring-line">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Vraag iets over je nieuws…" className="flex-1 bg-transparent outline-none placeholder:text-muted" enterKeyHint="search" />
          <button type="submit" aria-label="Verstuur" className="press flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white"><IconSend width={18} height={18} /></button>
        </div>
      </form>
    </div>
  );
}
