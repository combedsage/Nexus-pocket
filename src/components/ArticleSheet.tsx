import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CATEGORY_MAP } from '../db/categories';
import type { Summary } from '../db/types';
import { fullDate } from '../lib/format';
import { bestText, extractAndSummarize, summarize } from '../summary';
import { LEVEL_LABELS } from '../summary/types';
import { useSettings } from '../db/settings';
import { useApp } from './context';
import { IconClose, IconExternal, IconShare, IconStar } from './Icons';
import { Img } from './Img';

function SummaryPanel({ summary }: { summary: Summary }) {
  const lvl = LEVEL_LABELS[summary.level];
  const tone = { full: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', extracted: 'bg-sky-500/15 text-sky-700 dark:text-sky-300', rss: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', ai: 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300' }[summary.level];
  return (
    <section className="mt-6 rounded-3xl bg-paper p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-center gap-2">
        <span className="kicker text-muted">Samenvatting NEXUS</span>
        <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${tone}`}>{lvl.label}</span>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">{lvl.hint}</p>
      <div className="mt-4 space-y-4">
        {summary.sections.map((s) => (
          <div key={s.key}>
            <h4 className="text-[13px] font-semibold uppercase tracking-wide text-accent">{s.title}</h4>
            <p className={`mt-1 text-[16px] leading-relaxed ${s.found ? '' : 'italic text-muted'}`}>{s.text}</p>
          </div>
        ))}
      </div>
      {summary.notes.length > 0 && (
        <ul className="mt-4 space-y-1 border-t border-line pt-3 text-[12.5px] text-muted">{summary.notes.map((n) => <li key={n}>• {n}</li>)}</ul>
      )}
    </section>
  );
}

export function ArticleSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const a = useLiveQuery(() => db.articles.get(id), [id]);
  const { toast } = useApp();
  const settings = useSettings();
  const [busy, setBusy] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // leesgeschiedenis bijwerken
    const now = Date.now();
    db.articles.update(id, { readAt: now });
    db.history.add({ articleId: id, readAt: now });
    scroller.current?.scrollTo(0, 0);
  }, [id]);

  useEffect(() => { if (a && !a.summary) summarize(a).catch(() => {}); }, [a]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  if (!a) return null;
  const c = CATEGORY_MAP[a.category];
  const { text } = bestText(a);
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0).slice(0, 60);

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: a.title, url: a.link });
      else { await navigator.clipboard.writeText(a.link); toast('Link gekopieerd'); }
    } catch { /* geannuleerd */ }
  };
  const fav = async () => {
    await db.articles.update(a.id, { isFavorite: a.isFavorite ? 0 : 1 });
    toast(a.isFavorite ? 'Verwijderd uit bewaard' : 'Bewaard in je bibliotheek');
  };
  const extract = async () => {
    setBusy('extract');
    try { await extractAndSummarize(a); toast('Originele tekst opgehaald en lokaal opgeslagen'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Ophalen mislukt'); }
    finally { setBusy(null); }
  };
  const resummarize = async (provider?: string) => {
    setBusy('sum');
    try { await summarize(a, { force: true, provider }); } finally { setBusy(null); }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black/40" onClick={onClose}>
      <div ref={scroller} onClick={(e) => e.stopPropagation()} className="scroll-area mt-[max(env(safe-area-inset-top),10px)] flex-1 rounded-t-[32px] bg-card animate-sheet">
        <div className="relative">
          <Img src={a.imageUrl} category={a.category} className="aspect-[16/11] w-full rounded-t-[32px]" />
          <div className="absolute inset-x-0 top-0 flex justify-between p-4">
            <button onClick={onClose} aria-label="Sluiten" className="press flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"><IconClose /></button>
            <div className="flex gap-2">
              <button onClick={fav} aria-label="Bewaren" className={`press flex h-10 w-10 items-center justify-center rounded-full backdrop-blur ${a.isFavorite ? 'bg-accent text-white' : 'bg-black/45 text-white'}`}><IconStar fill={a.isFavorite ? 'currentColor' : 'none'} /></button>
              <button onClick={share} aria-label="Delen" className="press flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"><IconShare /></button>
            </div>
          </div>
        </div>
        <article className="mx-auto max-w-2xl px-5 pb-[calc(env(safe-area-inset-bottom)+40px)] pt-5">
          <div className="kicker" style={{ color: c.color }}>{c.emoji} {c.nameNl}{a.category !== a.originalCategory ? ' · herkend' : ''}</div>
          <h1 className="headline mt-2 text-[30px] leading-[1.12]">{a.title}</h1>
          <div className="mt-3 text-[13px] text-muted">
            {a.sourceName}{a.author ? ` · ${a.author}` : ''} · {fullDate(a.publishedAt)}
          </div>
          {a.duplicateOf && <div className="mt-2 text-[12.5px] text-muted">Vergelijkbaar bericht ook bij een andere bron.</div>}

          {a.summary ? <SummaryPanel summary={a.summary} /> : <div className="skeleton mt-6 h-56 rounded-3xl" />}

          <div className="mt-3 flex flex-wrap gap-2">
            {!a.extractedText && (
              <button onClick={extract} disabled={!!busy} className="press rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium ring-1 ring-line">
                {busy === 'extract' ? 'Ophalen…' : 'Haal originele tekst op'}
              </button>
            )}
            <button onClick={() => resummarize('local')} disabled={!!busy} className="press rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium ring-1 ring-line">Opnieuw (lokaal)</button>
            {settings.apiBaseUrl && settings.apiModel && (
              <button onClick={() => resummarize('api')} disabled={!!busy} className="press rounded-full bg-paper px-4 py-2 text-[13.5px] font-medium ring-1 ring-line">{busy === 'sum' ? 'Bezig…' : 'Samenvat met AI'}</button>
            )}
          </div>

          <div className="mt-8 border-t border-line pt-6">
            <div className="kicker mb-3 text-muted">{a.extractedText ? 'Tekst uit originele pagina' : a.content ? 'Tekst uit de feed' : 'Beschrijving uit de feed'}</div>
            <div className="space-y-4 font-serif text-[18px] leading-[1.65]">
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>

          <a href={a.link} target="_blank" rel="noopener noreferrer" className="press mt-8 flex items-center justify-center gap-2 rounded-2xl bg-ink py-4 font-semibold text-paper">
            Lees origineel bij {a.sourceName} <IconExternal width={18} height={18} />
          </a>
        </article>
      </div>
    </div>
  );
}
