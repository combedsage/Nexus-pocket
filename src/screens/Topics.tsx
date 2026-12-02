import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CATEGORIES, CATEGORY_MAP } from '../db/categories';
import type { CategoryId, Topic } from '../db/types';
import { rematchTopics } from '../feeds/engine';
import { hashId } from '../lib/text';
import { RowCard } from '../components/ArticleCard';
import { useApp } from '../components/context';
import { Card, Chip, Empty, ScreenHeader } from '../components/ui';
import { IconBack, IconChevron, IconPlus, IconTrash } from '../components/Icons';

const SUGGESTIONS: { name: string; keywords: string[]; category: CategoryId }[] = [
  { name: 'Bolt Action', keywords: ['bolt action', 'konflikt', 'warlord games', 'ww2', 'wwii', 'world war ii'], category: 'wargaming' },
  { name: 'Historisch wargaming', keywords: ['historical', 'historicals', 'flames of war', 'chain of command', 'sharp practice', 'black powder', 'saga', 'too fat lardies', 'napoleonic', 'perry miniatures', 'victrix'], category: 'wargaming' },
  { name: 'Miniaturen verven', keywords: ['painting', 'paint', 'airbrush', 'wet blending', 'glazing', 'edge highlight', 'contrast', 'weathering', 'basing', 'how to paint', 'schilderen', 'verven'], category: 'wargaming' },
  { name: 'Artemis', keywords: ['artemis', 'sls', 'orion'], category: 'space' },
  { name: 'Starship', keywords: ['starship', 'super heavy'], category: 'space' },
  { name: 'James Webb', keywords: ['james webb', 'jwst', 'webb telescope'], category: 'space' },
  { name: 'AI & LLMs', keywords: ['openai', 'anthropic', 'claude', 'chatgpt', 'gemini', 'llm', 'artificial intelligence'], category: 'tech' },
  { name: 'Apple', keywords: ['apple', 'iphone', 'ios', 'macbook'], category: 'tech' },
  { name: 'Oekraïne', keywords: ['ukraine', 'oekraïne', 'kyiv', 'zelensky'], category: 'world' },
  { name: 'NAVO', keywords: ['nato', 'navo'], category: 'world' },
  { name: 'Warhammer 40K', keywords: ['40k', 'warhammer 40,000', 'warhammer 40000', 'space marine', 'codex'], category: 'wargaming' },
  { name: 'Age of Sigmar', keywords: ['age of sigmar', 'aos', 'battletome'], category: 'wargaming' },
  { name: 'Nintendo', keywords: ['nintendo', 'switch 2', 'zelda', 'mario'], category: 'gaming' },
  { name: 'Archeologie', keywords: ['archaeolog', 'archeolog', 'ancient', 'excavat'], category: 'discoveries' },
];

function TopicDetail({ topic, onBack }: { topic: Topic; onBack: () => void }) {
  const articles = useLiveQuery(() => db.articles.where('topicIds').equals(topic.id).reverse().sortBy('publishedAt'), [topic.id]);
  useEffect(() => { db.topics.update(topic.id, { lastSeenAt: Date.now() }); }, [topic.id]);
  const remove = async () => {
    if (!confirm(`Onderwerp "${topic.name}" verwijderen?`)) return;
    await db.topics.delete(topic.id);
    await db.articles.where('topicIds').equals(topic.id).modify((a) => { a.topicIds = a.topicIds.filter((t) => t !== topic.id); });
    onBack();
  };
  return (
    <div>
      <div className="flex items-center justify-between px-3 pt-1">
        <button onClick={onBack} className="press flex items-center gap-1 py-2 text-accent"><IconBack width={20} height={20} /> Onderwerpen</button>
        <button onClick={remove} aria-label="Verwijderen" className="press p-2 text-muted"><IconTrash width={20} height={20} /></button>
      </div>
      <ScreenHeader kicker={topic.category ? CATEGORY_MAP[topic.category].nameNl : 'Onderwerp'} title={topic.name} />
      <div className="flex flex-wrap gap-1.5 px-5 pb-2">{topic.keywords.map((k) => <span key={k} className="rounded-full bg-card px-2.5 py-0.5 text-[12px] text-muted ring-1 ring-line">{k}</span>)}</div>
      {articles && !articles.length && <Empty title="Nog geen artikelen">Zodra een opgehaald artikel één van deze trefwoorden bevat, verschijnt het hier.</Empty>}
      <div className="divide-y divide-line px-5">{articles?.map((a) => <RowCard key={a.id} a={a} />)}</div>
    </div>
  );
}

export function Topics() {
  const { params, go } = useApp();
  const topics = useLiveQuery(() => db.topics.orderBy('createdAt').toArray(), [], []);
  const counts = useLiveQuery(async () => {
    const since = Date.now() - 7 * 86400_000;
    const out: Record<string, { week: number; fresh: number }> = {};
    for (const t of topics) {
      const list = await db.articles.where('topicIds').equals(t.id).toArray();
      out[t.id] = { week: list.filter((a) => a.publishedAt > since).length, fresh: list.filter((a) => a.fetchedAt > (t.lastSeenAt ?? 0)).length };
    }
    return out;
  }, [topics], {} as Record<string, { week: number; fresh: number }>);
  const [name, setName] = useState('');
  const [kw, setKw] = useState('');
  const [cat, setCat] = useState<CategoryId | ''>('');
  const [adding, setAdding] = useState(false);

  const selected = topics.find((t) => t.id === params.topic);
  if (selected) return <TopicDetail topic={selected} onBack={() => go('topics')} />;

  const add = async (n: string, keywords: string[], category?: CategoryId) => {
    const t: Topic = { id: hashId(n.toLowerCase() + Date.now()), name: n.trim(), keywords: keywords.length ? keywords : [n.trim().toLowerCase()], category, createdAt: Date.now(), lastSeenAt: 0 };
    await db.topics.add(t);
    await rematchTopics();
  };
  const submit = async () => {
    if (!name.trim()) return;
    await add(name, kw.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean), cat || undefined);
    setName(''); setKw(''); setCat(''); setAdding(false);
  };
  const unused = SUGGESTIONS.filter((s) => !topics.some((t) => t.name === s.name));

  return (
    <div>
      <ScreenHeader kicker="Interesse-tracker" title="Onderwerpen" right={
        <button onClick={() => setAdding(!adding)} aria-label="Onderwerp toevoegen" className="press mb-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white"><IconPlus width={20} height={20} /></button>
      } />
      {adding && (
        <Card className="mb-4 animate-rise">
          <div className="space-y-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam, bv. Mars-missies" className="w-full rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line" />
            <input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="Trefwoorden, komma-gescheiden" className="w-full rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line" />
            <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId)} className="w-full rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line">
              <option value="">Geen categorie</option>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.nameNl}</option>)}
            </select>
            <button onClick={submit} className="press w-full rounded-xl bg-ink py-3 font-semibold text-paper">Volgen</button>
            <p className="text-[12px] text-muted">Een artikel hoort bij een onderwerp als de titel of tekst één van de trefwoorden bevat. Bestaande artikelen worden direct opnieuw gekoppeld.</p>
          </div>
        </Card>
      )}
      {!topics.length && !adding && <Empty title="Volg je eerste onderwerp">Kies hieronder een suggestie of maak er zelf één met de plusknop.</Empty>}
      <div className="space-y-2 px-4">
        {topics.map((t) => {
          const c = t.category ? CATEGORY_MAP[t.category] : undefined;
          const n = counts[t.id];
          return (
            <button key={t.id} onClick={() => go('topics', { topic: t.id })} className="press flex w-full items-center gap-3 rounded-2xl bg-card p-4 text-left ring-1 ring-line/60">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl" style={{ background: (c?.color ?? '#888') + '22' }}>{c?.emoji ?? '#'}</div>
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold">{t.name}</div>
                <div className="truncate text-[12.5px] text-muted">{n ? `${n.week} deze week` : '…'} · {t.keywords.slice(0, 4).join(', ')}</div>
              </div>
              {n && n.fresh > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-white">{n.fresh}</span>}
              <IconChevron className="text-muted" width={18} height={18} />
            </button>
          );
        })}
      </div>
      {unused.length > 0 && (
        <>
          <div className="kicker mt-8 px-5 text-muted">Suggesties</div>
          <div className="mt-2 flex flex-wrap gap-2 px-4">
            {unused.map((s) => <Chip key={s.name} onClick={() => add(s.name, s.keywords, s.category)}>{CATEGORY_MAP[s.category].emoji} {s.name}</Chip>)}
          </div>
        </>
      )}
    </div>
  );
}
