import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CATEGORIES, CATEGORY_MAP } from '../db/categories';
import type { Article } from '../db/types';
import { greeting, todayKey } from '../lib/format';
import { HeroCard, MiniCard, RowCard } from '../components/ArticleCard';
import { useApp } from '../components/context';
import { Empty, RefreshButton, SectionTitle, Skeleton, useProgress } from '../components/ui';
import { IconChevron } from '../components/Icons';

export function Home() {
  const { go } = useApp();
  const p = useProgress();
  const briefing = useLiveQuery(() => db.briefings.get(todayKey()), []);
  const latest = useLiveQuery(() => db.briefings.orderBy('createdAt').last(), []);
  const b = briefing ?? latest;
  const ids = b ? [b.leadId, ...b.sections.flatMap((s) => s.articleIds)].filter(Boolean) as string[] : [];
  const articles = useLiveQuery(async () => {
    const list = await db.articles.bulkGet(ids);
    return Object.fromEntries(list.filter(Boolean).map((a) => [a!.id, a!])) as Record<string, Article>;
  }, [ids.join(',')]);
  const topics = useLiveQuery(() => db.topics.toArray(), [], []);
  const count = useLiveQuery(() => db.articles.count(), [], 0);
  const sourcesOk = useLiveQuery(() => db.sources.filter((s) => s.enabled && s.status === 'ok').count(), [], 0);

  const date = new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
  const lead = b?.leadId ? articles?.[b.leadId] : undefined;

  return (
    <div>
      <header className="flex items-end justify-between px-5 pb-2 pt-2">
        <div>
          <div className="kicker text-muted">{date}</div>
          <h1 className="headline text-[34px] leading-tight">{greeting()}</h1>
        </div>
        <RefreshButton />
      </header>

      <div className="flex gap-2 overflow-x-auto px-5 pb-2 text-[12.5px] text-muted no-scrollbar">
        <span className="shrink-0 rounded-full bg-card px-3 py-1 ring-1 ring-line">{count} artikelen lokaal</span>
        <span className="shrink-0 rounded-full bg-card px-3 py-1 ring-1 ring-line">{sourcesOk} bronnen bereikbaar</span>
        {b && b.totalNew > 0 && <span className="shrink-0 rounded-full bg-accent/15 px-3 py-1 font-medium text-accent">{b.totalNew} nieuw vandaag</span>}
      </div>

      {!b && (p.running ? (
        <div className="space-y-4 px-4 pt-3"><Skeleton className="aspect-[4/5] w-full rounded-[28px]" /><Skeleton className="h-24" /></div>
      ) : (
        <Empty title="Je eerste briefing staat klaar om te laden">
          Tik op vernieuwen om de nieuwste artikelen uit je bronnen op te halen. Werken veel bronnen niet? Bekijk dan Instellingen → Bronnen.
        </Empty>
      ))}

      {lead && <div className="mt-3 px-4"><HeroCard a={lead} label="Topverhaal" /></div>}

      {b && topics.length > 0 && (
        <>
          <SectionTitle action={<button onClick={() => go('topics')} className="text-[13px] font-medium text-accent">Alles</button>}>Jouw onderwerpen</SectionTitle>
          <div className="flex gap-2 overflow-x-auto px-5 no-scrollbar">
            {topics.map((t) => {
              const hit = b.topicHits.find((h) => h.topicId === t.id)?.count ?? 0;
              return (
                <button key={t.id} onClick={() => go('topics', { topic: t.id })} className="press shrink-0 rounded-2xl bg-card px-4 py-3 text-left ring-1 ring-line">
                  <div className="text-[15px] font-semibold">{t.name}</div>
                  <div className={`text-[12px] ${hit ? 'text-accent' : 'text-muted'}`}>{hit ? `${hit} artikelen (24u)` : 'geen nieuws'}</div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {b && CATEGORIES.map((c) => {
        const sec = b.sections.find((s) => s.categoryId === c.id);
        const list = (sec?.articleIds ?? []).map((id) => articles?.[id]).filter(Boolean) as Article[];
        if (!list.length) return null;
        return (
          <section key={c.id}>
            <SectionTitle action={<button onClick={() => go('discover', { cat: c.id })} className="flex items-center text-[13px] font-medium" style={{ color: c.color }}>Meer <IconChevron width={16} height={16} /></button>}>
              <span className="mr-1.5">{c.emoji}</span>{c.nameNl}
            </SectionTitle>
            <div className="px-5">
              <div className="divide-y divide-line">{list.map((a) => <RowCard key={a.id} a={a} />)}</div>
            </div>
          </section>
        );
      })}

      {b && <MoreToExplore />}
      <div className="h-6" />
    </div>
  );
}

function MoreToExplore() {
  const recent = useLiveQuery(() => db.articles.orderBy('publishedAt').reverse().filter((a) => !a.readAt && !a.duplicateOf && !!a.imageUrl).limit(10).toArray(), [], []);
  if (!recent.length) return null;
  return (
    <>
      <SectionTitle>Net binnen</SectionTitle>
      <div className="flex gap-3 overflow-x-auto px-5 pb-2 no-scrollbar">{recent.map((a) => <MiniCard key={a.id} a={a} />)}</div>
      <p className="px-5 pt-3 text-[12px] text-muted">Categorieën: {Object.values(CATEGORY_MAP).map((c) => c.emoji).join(' ')} · briefing wordt bij elke update lokaal opnieuw samengesteld.</p>
    </>
  );
}
