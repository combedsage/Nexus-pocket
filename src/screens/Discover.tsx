import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CATEGORIES, isGamesWorkshop } from '../db/categories';
import type { CategoryId } from '../db/types';
import { LargeCard, RowCard } from '../components/ArticleCard';
import { useApp } from '../components/context';
import { Chip, Empty, RefreshButton, ScreenHeader } from '../components/ui';
import { IconSearch } from '../components/Icons';

const PAGE = 30;

export function Discover() {
  const { params } = useApp();
  const [cat, setCat] = useState<CategoryId | 'all'>((params.cat as CategoryId) || 'all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [noGW, setNoGW] = useState(false);
  useEffect(() => { if (params.cat) setCat(params.cat as CategoryId); }, [params.cat]);
  useEffect(() => setLimit(PAGE), [cat, q, unreadOnly, noGW]);

  const articles = useLiveQuery(() => {
    const needle = q.trim().toLowerCase();
    return db.articles.orderBy('publishedAt').reverse()
      .filter((a) => !a.duplicateOf && (cat === 'all' || a.category === cat) && (!unreadOnly || !a.readAt) && (!noGW || cat !== 'wargaming' || !isGamesWorkshop(a.title + ' ' + a.description)) &&
        (!needle || a.title.toLowerCase().includes(needle) || a.description.toLowerCase().includes(needle) || a.sourceName.toLowerCase().includes(needle)))
      .limit(limit + 1).toArray();
  }, [cat, q, limit, unreadOnly, noGW]);

  const list = articles?.slice(0, limit) ?? [];
  return (
    <div>
      <ScreenHeader kicker="Nieuwsfeed" title="Ontdek" right={<RefreshButton />} />
      <div className="px-4">
        <label className="flex items-center gap-2 rounded-2xl bg-card px-3.5 py-2.5 ring-1 ring-line">
          <IconSearch width={18} height={18} className="text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter op titel of bron" className="w-full bg-transparent outline-none placeholder:text-muted" />
        </label>
      </div>
      <div className="sticky top-0 z-10 -mt-1 bg-paper/95 py-3 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto px-4 no-scrollbar">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>Alles</Chip>
          {CATEGORIES.map((c) => <Chip key={c.id} active={cat === c.id} color={c.color} onClick={() => setCat(c.id)}>{c.emoji} {c.nameNl}</Chip>)}
          <Chip active={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>Ongelezen</Chip>
          {cat === 'wargaming' && <Chip active={noGW} onClick={() => setNoGW(!noGW)}>Zonder Warhammer</Chip>}
        </div>
      </div>
      {articles && !list.length && <Empty title="Geen artikelen">Er zijn (nog) geen artikelen die hierbij passen. Vernieuw, of controleer of de bronnen in deze categorie bereikbaar zijn.</Empty>}
      <div className="space-y-4 px-4">
        {list.slice(0, 2).map((a) => <LargeCard key={a.id} a={a} />)}
      </div>
      <div className="mt-2 divide-y divide-line px-5">
        {list.slice(2).map((a, i) => (i % 9 === 8 ? <div key={a.id} className="py-3"><LargeCard a={a} /></div> : <RowCard key={a.id} a={a} />))}
      </div>
      {articles && articles.length > limit && (
        <div className="px-5 py-4"><button onClick={() => setLimit(limit + PAGE)} className="press w-full rounded-2xl bg-card py-3 font-medium ring-1 ring-line">Meer laden</button></div>
      )}
    </div>
  );
}
