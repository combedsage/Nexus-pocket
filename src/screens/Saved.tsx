import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Article } from '../db/types';
import { RowCard } from '../components/ArticleCard';
import { Chip, Empty, ScreenHeader } from '../components/ui';

export function Saved() {
  const [tab, setTab] = useState<'fav' | 'history'>('fav');
  const favs = useLiveQuery(() => db.articles.where('isFavorite').equals(1).reverse().sortBy('publishedAt'), []);
  const history = useLiveQuery(async () => {
    const entries = await db.history.orderBy('readAt').reverse().limit(300).toArray();
    const seen = new Set<string>();
    const ids = entries.filter((e) => (seen.has(e.articleId) ? false : (seen.add(e.articleId), true))).map((e) => e.articleId).slice(0, 100);
    return (await db.articles.bulkGet(ids)).filter(Boolean) as Article[];
  }, []);
  const clearHistory = async () => {
    if (!confirm('Leesgeschiedenis wissen?')) return;
    await db.history.clear();
    await db.articles.where('readAt').above(0).modify((a) => { delete a.readAt; });
  };
  const list = tab === 'fav' ? favs : history;
  return (
    <div>
      <ScreenHeader kicker="Mijn bibliotheek" title="Bewaard" />
      <div className="flex gap-2 px-4 pb-2">
        <Chip active={tab === 'fav'} onClick={() => setTab('fav')}>★ Favorieten {favs ? `(${favs.length})` : ''}</Chip>
        <Chip active={tab === 'history'} onClick={() => setTab('history')}>Geschiedenis</Chip>
        {tab === 'history' && !!history?.length && <button onClick={clearHistory} className="ml-auto text-[13px] text-muted">Wissen</button>}
      </div>
      {list && !list.length && (tab === 'fav'
        ? <Empty title="Nog niets bewaard">Tik op de ster in een artikel. Bewaarde artikelen blijven altijd offline beschikbaar en worden nooit automatisch opgeruimd.</Empty>
        : <Empty title="Nog niets gelezen">Artikelen die je opent verschijnen hier.</Empty>)}
      <div className="divide-y divide-line px-5">{list?.map((a) => <RowCard key={a.id} a={a} />)}</div>
    </div>
  );
}
