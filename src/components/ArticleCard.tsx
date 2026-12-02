import { CATEGORY_MAP } from '../db/categories';
import type { Article } from '../db/types';
import { timeAgo } from '../lib/format';
import { truncate } from '../lib/text';
import { useApp } from './context';
import { Img } from './Img';

function Meta({ a, light }: { a: Article; light?: boolean }) {
  const c = CATEGORY_MAP[a.category];
  return (
    <div className={`flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap text-[12px] ${light ? 'text-white/80' : 'text-muted'}`}>
      <span className="kicker shrink-0 whitespace-nowrap" style={{ color: light ? "#fff" : c.color }}>{c.nameNl}</span>
      <span>·</span><span className="truncate">{a.sourceName}</span><span>·</span><span className="shrink-0">{timeAgo(a.publishedAt)}</span>
      {a.isFavorite ? <span className="text-accent">★</span> : null}
    </div>
  );
}

export function HeroCard({ a, label }: { a: Article; label?: string }) {
  const { openArticle } = useApp();
  return (
    <button onClick={() => openArticle(a.id)} className="press relative block w-full overflow-hidden rounded-[28px] text-left shadow-xl shadow-black/10 animate-rise">
      <Img src={a.imageUrl} category={a.category} className="aspect-[4/5] w-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5">
        {label && <div className="kicker mb-2 inline-block rounded-full bg-white/15 px-2.5 py-1 text-white backdrop-blur">{label}</div>}
        <h2 className="headline text-[28px] leading-[1.1] text-white">{a.title}</h2>
        {a.description && <p className="mt-2 line-clamp-2 text-[15px] text-white/80">{truncate(a.description, 180)}</p>}
        <div className="mt-3"><Meta a={a} light /></div>
      </div>
    </button>
  );
}

export function LargeCard({ a }: { a: Article }) {
  const { openArticle } = useApp();
  return (
    <button onClick={() => openArticle(a.id)} className={`press block w-full overflow-hidden rounded-3xl bg-card text-left shadow-sm ring-1 ring-line/60 animate-rise ${a.readAt ? 'opacity-75' : ''}`}>
      <Img src={a.imageUrl} category={a.category} className="aspect-[16/9] w-full" />
      <div className="p-4">
        <Meta a={a} />
        <h3 className="headline mt-1.5 text-[21px] leading-snug">{a.title}</h3>
        {a.description && <p className="mt-1.5 line-clamp-3 text-[15px] leading-relaxed text-muted">{truncate(a.description, 240)}</p>}
      </div>
    </button>
  );
}

export function RowCard({ a }: { a: Article }) {
  const { openArticle } = useApp();
  return (
    <button onClick={() => openArticle(a.id)} className={`press flex w-full gap-3 py-3 text-left animate-rise ${a.readAt ? 'opacity-70' : ''}`}>
      <div className="min-w-0 flex-1">
        <Meta a={a} />
        <h3 className="headline mt-1 line-clamp-3 text-[17px] leading-snug">{a.title}</h3>
      </div>
      <Img src={a.imageUrl} category={a.category} className="h-[84px] w-[84px] shrink-0 rounded-2xl" />
    </button>
  );
}

export function MiniCard({ a }: { a: Article }) {
  const { openArticle } = useApp();
  return (
    <button onClick={() => openArticle(a.id)} className="press w-[240px] shrink-0 overflow-hidden rounded-3xl bg-card text-left ring-1 ring-line/60">
      <Img src={a.imageUrl} category={a.category} className="aspect-[3/2] w-full" />
      <div className="p-3">
        <div className="text-[11px] text-muted">{a.sourceName} · {timeAgo(a.publishedAt)}</div>
        <h4 className="headline mt-1 line-clamp-3 text-[15px] leading-snug">{a.title}</h4>
      </div>
    </button>
  );
}
