import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { onProgress, runUpdate, type UpdateProgress } from '../feeds/engine';
import { useSettings } from '../db/settings';
import { timeAgo } from '../lib/format';
import { useOnline } from '../lib/pwa';
import { IconRefresh, IconWifiOff } from './Icons';

export function useProgress() {
  const [p, setP] = useState<UpdateProgress>({ running: false, done: 0, total: 0, newArticles: 0, failed: 0 });
  useEffect(() => onProgress(setP), []);
  return p;
}

export function ScreenHeader({ kicker, title, right }: { kicker?: string; title: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-5 pb-3 pt-2">
      <div className="min-w-0">
        {kicker && <div className="kicker text-muted">{kicker}</div>}
        <h1 className="headline truncate text-[34px] leading-tight">{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function RefreshButton() {
  const p = useProgress();
  return (
    <button aria-label="Vernieuwen" onClick={() => runUpdate()} disabled={p.running}
      className="press mb-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-card ring-1 ring-line">
      <IconRefresh className={p.running ? 'animate-spin text-accent' : ''} width={19} height={19} />
    </button>
  );
}

/** Vaste statusbalk bovenaan: internet en update-status. */
export function StatusBar() {
  const online = useOnline();
  const p = useProgress();
  const s = useSettings();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);
  let content: ReactNode;
  if (!online) content = <><IconWifiOff width={14} height={14} /> Offline · lokale artikelen{s.lastUpdate ? ` · bijgewerkt ${timeAgo(s.lastUpdate)}` : ''}</>;
  else if (p.running) content = <><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Bijwerken {p.done}/{p.total}{p.newArticles ? ` · ${p.newArticles} nieuw` : ''}</>;
  else if (p.message && p.finishedAt && Date.now() - p.finishedAt < 8000) content = <><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {p.message}</>;
  else content = <><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online{s.lastUpdate ? ` · bijgewerkt ${timeAgo(s.lastUpdate)}` : ' · nog niet bijgewerkt'}</>;
  return (
    <div className="flex items-center justify-center px-4 pb-1">
      <div className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium ${online ? 'text-muted' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>{content}</div>
      {p.running && <div className="fixed left-0 top-0 z-50 h-0.5 bg-accent transition-all" style={{ width: `${p.total ? (p.done / p.total) * 100 : 5}%` }} />}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-2 mt-7 flex items-baseline justify-between px-5"><h2 className="headline text-[22px]">{children}</h2>{action}</div>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-5 mt-6 rounded-3xl border border-dashed border-line p-6 text-center">
      <div className="headline text-lg">{title}</div>
      {children && <div className="mt-2 text-[14px] leading-relaxed text-muted">{children}</div>}
    </div>
  );
}

export function Chip({ active, onClick, children, color }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string }) {
  return (
    <button onClick={onClick} className={`press shrink-0 rounded-full px-3.5 py-1.5 text-[13.5px] font-medium ring-1 transition-colors ${active ? 'bg-ink text-paper ring-ink' : 'bg-card text-ink ring-line'}`}
      style={active && color ? { background: color, color: '#fff', boxShadow: 'none' } : undefined}>{children}</button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-4 rounded-3xl bg-card p-4 ring-1 ring-line/60 ${className}`}>{children}</div>;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-line'}`}>
      <span className={`absolute top-[2px] h-[26px] w-[26px] rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-[2px]'}`} />
    </button>
  );
}

export function Skeleton({ className = '' }: { className?: string }) { return <div className={`skeleton rounded-2xl ${className}`} />; }
