import { useCallback, useEffect, useRef, useState } from 'react';
import { AppContext, type Tab } from './components/context';
import { BottomNav } from './components/BottomNav';
import { ArticleSheet } from './components/ArticleSheet';
import { StatusBar } from './components/ui';
import { Home } from './screens/Home';
import { Discover } from './screens/Discover';
import { Topics } from './screens/Topics';
import { Saved } from './screens/Saved';
import { Ask } from './screens/Ask';
import { Settings } from './screens/Settings';
import { setSetting, useSettings } from './db/settings';
import { requestPersistence, syncDefaultSources } from './db/db';
import { startScheduler } from './feeds/scheduler';
import { runUpdate } from './feeds/engine';
import { isIOS, isStandalone } from './lib/pwa';

const TABS: Tab[] = ['home', 'discover', 'topics', 'saved', 'ask', 'settings'];

function parseHash(): { tab: Tab; params: Record<string, string>; article?: string } {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const params = Object.fromEntries(new URLSearchParams(query));
  const tab = (TABS.includes(path as Tab) ? path : 'home') as Tab;
  const { a, ...rest } = params;
  return { tab, params: rest, article: a };
}

function Welcome({ onDone }: { onDone: () => void }) {
  const start = async () => { await requestPersistence(); await setSetting('onboarded', true); onDone(); runUpdate(); };
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-gradient-to-b from-[#0b0d12] via-[#121626] to-[#2a1a14] p-6 pb-[calc(env(safe-area-inset-bottom)+28px)] text-white">
      <div className="animate-rise">
        <img src="./icons/icon-192.png" alt="" className="h-20 w-20 rounded-[22px] shadow-2xl" />
        <h1 className="headline mt-6 text-[44px] leading-none">NEXUS<br />POCKET</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-white/80">Jouw persoonlijke nieuwsbriefing over ruimtevaart, technologie, de wereld, wargaming, gaming en bijzondere ontdekkingen.</p>
        <ul className="mt-5 space-y-2 text-[14.5px] text-white/75">
          <li>• Alles wordt lokaal op dit toestel opgeslagen, zonder account of tracking</li>
          <li>• Leesbaar offline, met samenvattingen die niets verzinnen</li>
          <li>• Werkt bij zolang de app open is</li>
        </ul>
        {isIOS() && !isStandalone() && <p className="mt-5 rounded-2xl bg-white/10 p-3 text-[13.5px] text-white/85">Tip: tik op <b>Deel</b> → <b>Zet op beginscherm</b> voor de volledige app-ervaring.</p>}
        <button onClick={start} className="press mt-7 w-full rounded-2xl bg-[#ff8048] py-4 text-[17px] font-semibold text-white">Start mijn briefing</button>
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [welcomeDone, setWelcomeDone] = useState(false);
  const toastTimer = useRef<number>();
  const settings = useSettings();
  const mainRef = useRef<HTMLDivElement>(null);
  const [settingsLoaded, setLoaded] = useState(false);

  useEffect(() => { const t = setTimeout(() => setLoaded(true), 250); return () => clearTimeout(t); }, []);
  useEffect(() => { const on = () => setRoute(parseHash()); window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  useEffect(() => {
    // eerst de standaardbronnen bijwerken naar deze app-versie, dan pas updates plannen
    let stop: (() => void) | undefined;
    let cancelled = false;
    syncDefaultSources().catch(() => {}).finally(() => { if (!cancelled) stop = startScheduler(); });
    return () => { cancelled = true; stop?.(); };
  }, []);

  // Thema
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', dark ? '#0b0d12' : '#f6f3ee'));
    };
    apply();
    mq.addEventListener('change', apply);
    try { localStorage.setItem('nexus-theme', settings.theme); } catch { /* */ }
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const nav = (tab: Tab, params: Record<string, string> = {}, article?: string) => {
    const q = new URLSearchParams({ ...params, ...(article ? { a: article } : {}) }).toString();
    location.hash = `#/${tab}${q ? '?' + q : ''}`;
  };
  const go = useCallback((tab: Tab, params: Record<string, string> = {}) => {
    if (tab === route.tab && !Object.keys(params).length && !route.article) mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    nav(tab, params);
  }, [route]);
  const openArticle = useCallback((id: string) => nav(route.tab, route.params, id), [route]);
  const closeArticle = useCallback(() => { if (history.length > 1) history.back(); else nav(route.tab, route.params); }, [route]);
  const toast = useCallback((m: string) => { setToastMsg(m); clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600); }, []);

  useEffect(() => { mainRef.current?.scrollTo(0, 0); }, [route.tab, route.params.topic]);

  const Screen = { home: Home, discover: Discover, topics: Topics, saved: Saved, ask: Ask, settings: Settings }[route.tab];

  return (
    <AppContext.Provider value={{ tab: route.tab, params: route.params, go, openArticle, toast }}>
      <div className="flex h-full flex-col">
        <div className="pt-safe"><StatusBar /></div>
        <main ref={mainRef} className="scroll-area flex-1 pb-[calc(env(safe-area-inset-bottom)+76px)]">
          <div className="mx-auto max-w-xl" key={route.tab}><Screen /></div>
        </main>
        <BottomNav />
        {route.article && <ArticleSheet id={route.article} onClose={closeArticle} />}
        {toastMsg && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+90px)] z-50 flex justify-center px-6">
            <div className="animate-rise rounded-full bg-ink px-4 py-2.5 text-center text-[14px] font-medium text-paper shadow-xl">{toastMsg}</div>
          </div>
        )}
        {settingsLoaded && !settings.onboarded && !welcomeDone && <Welcome onDone={() => setWelcomeDone(true)} />}
      </div>
    </AppContext.Provider>
  );
}
