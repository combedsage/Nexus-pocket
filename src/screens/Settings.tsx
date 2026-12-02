import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CATEGORIES, CATEGORY_MAP } from '../db/categories';
import type { CategoryId, Source } from '../db/types';
import { setSetting, useSettings, type Settings as S } from '../db/settings';
import { cleanup, runUpdate, testFeed, updateSource } from '../feeds/engine';
import { mirrorIndex, relayAvailable, type MirrorIndex } from '../feeds/fetcher';
import { downloadBackup, importDatabase, wipeAll } from '../lib/backup';
import { bytes, timeAgo } from '../lib/format';
import { isIOS, isSecure, isStandalone } from '../lib/pwa';
import { hashId } from '../lib/text';
import { useApp } from '../components/context';
import { Card, ScreenHeader, Toggle, useProgress } from '../components/ui';
import { IconPlus, IconRefresh, IconTrash } from '../components/Icons';

function Group({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="kicker mb-2 px-6 text-muted">{title}</div>
      <Card className="divide-y divide-line !p-0">{children}</Card>
      {footer && <p className="mt-2 px-6 text-[12.5px] leading-relaxed text-muted">{footer}</p>}
    </section>
  );
}
function Row({ label, sub, children }: { label: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div className="min-w-0 flex-1"><div className="text-[15.5px]">{label}</div>{sub && <div className="mt-0.5 text-[12.5px] text-muted">{sub}</div>}</div>
      {children}
    </div>
  );
}

const STATUS: Record<Source['status'], { label: string; cls: string }> = {
  ok: { label: 'bereikbaar', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  blocked: { label: 'geblokkeerd (CORS)', cls: 'bg-red-500/15 text-red-600 dark:text-red-300' },
  error: { label: 'fout', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  unknown: { label: 'niet getest', cls: 'bg-line text-muted' },
  checking: { label: 'testen…', cls: 'bg-sky-500/15 text-sky-700' },
};

function SourcesManager() {
  const { toast } = useApp();
  const sources = useLiveQuery(() => db.sources.toArray(), [], []);
  const [testing, setTesting] = useState(false);
  const [open, setOpen] = useState<CategoryId | null>(null);
  const [url, setUrl] = useState('');
  const [cat, setCat] = useState<CategoryId>('tech');
  const [result, setResult] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const testAll = async () => {
    setTesting(true);
    const list = sources.filter((s) => s.enabled);
    await db.sources.where('id').anyOf(list.map((s) => s.id)).modify({ status: 'checking' });
    const q = [...list];
    await Promise.all(Array.from({ length: 5 }, async () => { while (q.length) await updateSource(q.shift()!); }));
    setTesting(false);
    const after = await db.sources.toArray();
    toast(`${after.filter((s) => s.enabled && s.status === 'ok').length} van ${list.length} bronnen bereikbaar`);
  };

  const tryAdd = async () => {
    setBusy(true); setResult('');
    try {
      const u = new URL(url.trim()).toString();
      if (sources.some((s) => s.url === u)) throw new Error('Deze feed staat al in je lijst.');
      const r = await testFeed(u);
      const src: Source = { id: 'custom-' + hashId(u), name: r.title || new URL(u).hostname, url: u, site: new URL(u).hostname, category: cat, lang: 'en', enabled: true, isCustom: true, status: 'ok', via: r.via };
      await db.sources.add(src);
      setResult(`✓ "${src.name}" toegevoegd · ${r.count} items · via ${r.via}`);
      setUrl('');
      updateSource(src);
    } catch (e) {
      setResult('✗ ' + (e instanceof Error ? e.message : String(e)) + ' – controleer de URL. Is de feed geblokkeerd door CORS, gebruik dan de lokale relay of een eigen proxy.');
    } finally { setBusy(false); }
  };

  const ok = sources.filter((s) => s.enabled && s.status === 'ok').length;
  const enabled = sources.filter((s) => s.enabled).length;
  return (
    <>
      <Group title={`Bronnen · ${ok}/${enabled} bereikbaar`} footer="Status wordt bij elke update in déze browser gemeten. ‘Geblokkeerd (CORS)’ betekent dat de nieuwssite browser-toegang vanaf andere websites weigert; dat ligt aan de bron, niet aan je verbinding.">
        <Row label="Test alle bronnen" sub="Haalt elke actieve feed op en toont de route">
          <button onClick={testAll} disabled={testing} className="press flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-paper">
            <IconRefresh width={15} height={15} className={testing ? 'animate-spin' : ''} /> {testing ? 'Bezig' : 'Test'}
          </button>
        </Row>
        {CATEGORIES.map((c) => {
          const list = sources.filter((s) => s.category === c.id);
          const okC = list.filter((s) => s.enabled && s.status === 'ok').length;
          return (
            <div key={c.id}>
              <button onClick={() => setOpen(open === c.id ? null : c.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <span className="text-xl">{c.emoji}</span>
                <span className="flex-1 text-[15.5px]">{c.nameNl}</span>
                <span className="text-[12.5px] text-muted">{okC}/{list.filter((s) => s.enabled).length}</span>
              </button>
              {open === c.id && (
                <div className="space-y-1 bg-paper/60 px-3 pb-3">
                  {list.map((s) => (
                    <div key={s.id} className="flex items-center gap-2 rounded-xl px-2 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2"><span className="truncate text-[14.5px] font-medium">{s.name}</span>{s.isCustom && <span className="text-[10px] text-muted">eigen</span>}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                          <span className={`rounded-full px-2 py-px font-medium ${STATUS[s.status].cls}`}>{STATUS[s.status].label}{s.status === 'ok' && s.via ? ` · ${s.via}` : ''}</span>
                          {s.lastChecked && <span>{timeAgo(s.lastChecked)}</span>}
                          {s.status === 'ok' && s.lastNewCount !== undefined && <span>· {s.lastNewCount} nieuw</span>}
                          {s.lastError && s.status !== 'ok' && <span className="truncate">· {s.lastError}</span>}
                        </div>
                      </div>
                      {s.isCustom && <button aria-label="Verwijder bron" onClick={async () => { if (confirm(`${s.name} verwijderen?`)) await db.sources.delete(s.id); }} className="p-1.5 text-muted"><IconTrash width={17} height={17} /></button>}
                      <Toggle on={s.enabled} label={s.name} onChange={(v) => db.sources.update(s.id, { enabled: v })} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </Group>
      <Group title="Eigen RSS-feed toevoegen" footer="Plak de URL van een RSS- of Atom-feed. De feed wordt eerst getest voordat hij wordt toegevoegd.">
        <div className="space-y-2.5 p-4">
          <input value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="off" autoCorrect="off" placeholder="https://voorbeeld.nl/feed" className="w-full rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line" />
          <div className="flex gap-2">
            <select value={cat} onChange={(e) => setCat(e.target.value as CategoryId)} className="flex-1 rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line">
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.nameNl}</option>)}
            </select>
            <button onClick={tryAdd} disabled={busy || !url} className="press flex items-center gap-1 rounded-xl bg-accent px-4 font-semibold text-white disabled:opacity-50"><IconPlus width={18} height={18} />{busy ? 'Testen' : 'Voeg toe'}</button>
          </div>
          {result && <p className="text-[13px] leading-relaxed">{result}</p>}
        </div>
      </Group>
    </>
  );
}

function Field({ label, value, onSave, placeholder, type = 'text' }: { label: string; value: string; onSave: (v: string) => void; placeholder?: string; type?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <div className="px-4 py-3">
      <div className="mb-1 text-[13px] text-muted">{label}</div>
      <input type={type} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onSave(v.trim())} placeholder={placeholder}
        autoCapitalize="off" autoCorrect="off" className="w-full rounded-xl bg-paper px-3 py-2.5 outline-none ring-1 ring-line" />
    </div>
  );
}

export function Settings() {
  const s = useSettings();
  const { toast } = useApp();
  const p = useProgress();
  const [relay, setRelay] = useState<boolean | null>(null);
  const [mirror, setMirror] = useState<MirrorIndex | null | undefined>(undefined);
  const [usage, setUsage] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({});
  const [includeArticles, setIncludeArticles] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const counts = useLiveQuery(async () => ({ articles: await db.articles.count(), favs: await db.articles.where('isFavorite').equals(1).count(), topics: await db.topics.count() }), [], { articles: 0, favs: 0, topics: 0 });

  useEffect(() => {
    relayAvailable(true).then(setRelay);
    mirrorIndex(true).then(setMirror);
    navigator.storage?.estimate?.().then(async (e) => setUsage({ usage: e.usage, quota: e.quota, persisted: await navigator.storage.persisted?.() }));
  }, []);

  const set = <K extends keyof S>(k: K, v: S[K]) => setSetting(k, v);
  const setTheme = (t: S['theme']) => { set('theme', t); };

  const onImport = async (f?: File) => {
    if (!f) return;
    const replace = confirm('Bestaande gegevens VERVANGEN door de back-up?\n\nOK = vervangen · Annuleren = samenvoegen');
    try { const c = await importDatabase(f, replace ? 'replace' : 'merge'); toast(`Back-up geïmporteerd: ${c.articles ?? 0} artikelen, ${c.topics ?? 0} onderwerpen`); }
    catch (e) { toast(e instanceof Error ? e.message : 'Import mislukt'); }
  };

  return (
    <div className="pb-8">
      <ScreenHeader kicker="NEXUS POCKET" title="Instellingen" />

      <Group title="Weergave">
        <div className="flex gap-1 p-2">
          {(['system', 'light', 'dark'] as const).map((t) => (
            <button key={t} onClick={() => setTheme(t)} className={`press flex-1 rounded-xl py-2.5 text-[14px] font-medium ${s.theme === t ? 'bg-ink text-paper' : 'text-muted'}`}>
              {{ system: 'Automatisch', light: 'Licht', dark: 'Donker' }[t]}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Updates" footer="NEXUS werkt bij zolang de app geopend is: bij openen, bij terugkeren naar de app en periodiek op de voorgrond. iOS laat web-apps niet betrouwbaar op de achtergrond draaien, dus updates op de achtergrond (bv. elke twee uur met de app gesloten) zijn niet mogelijk.">
        <Row label="Nu bijwerken" sub={p.running ? `Bezig: ${p.done}/${p.total}` : s.lastUpdate ? `Laatst: ${timeAgo(s.lastUpdate)}` : 'Nog nooit'}>
          <button onClick={() => runUpdate()} disabled={p.running} className="press rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-paper">{p.running ? '…' : 'Vernieuw'}</button>
        </Row>
        <Row label="Bijwerken bij openen"><Toggle on={s.refreshOnOpen} onChange={(v) => set('refreshOnOpen', v)} /></Row>
        <Row label="Interval zolang actief">
          <select value={s.refreshMinutes} onChange={(e) => set('refreshMinutes', Number(e.target.value))} className="rounded-lg bg-paper px-2 py-1.5 ring-1 ring-line">
            {[15, 30, 60, 120, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} uur`}</option>)}
          </select>
        </Row>
        <Row label="Max. artikelen per feed">
          <select value={s.maxPerFeed} onChange={(e) => set('maxPerFeed', Number(e.target.value))} className="rounded-lg bg-paper px-2 py-1.5 ring-1 ring-line">
            {[15, 25, 40, 60, 100].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Row>
      </Group>

      <Group title="Wargaming" footer="Toont in de dagelijkse briefing maximaal één Games Workshop-artikel (Warhammer, 40K, Age of Sigmar…), zodat er ruimte blijft voor Bolt Action, historisch wargaming en verven. In Ontdek kun je bij Wargaming ook ‘Zonder Warhammer’ kiezen.">
        <Row label="Games Workshop beperken"><Toggle on={s.limitGW} onChange={(v) => set('limitGW', v)} /></Row>
      </Group>

      <SourcesManager />

      <Group title="Ophaalroutes (CORS)" footer={<>Volgorde: <b>direct</b> → <b>GitHub-feedspiegel</b> → <b>lokale relay</b> → <b>eigen proxy</b>. De feedspiegel is een geplande GitHub Action die de standaardfeeds ongeveer elk uur ophaalt en naast de app publiceert; GitHub voert geplande taken soms met vertraging uit. Eigen toegevoegde feeds staan niet in de spiegel. Er is geen verplichte externe proxy. De lokale relay bestaat alleen als je de app vanaf je eigen pc serveert (npm run dev of npm run serve:https). Een eigen proxy is optioneel, bijvoorbeeld een gratis Cloudflare Worker uit de map tools/; gebruik <code>{'{url}'}</code> als plaatshouder.</>}>
        <Row label="GitHub-feedspiegel" sub={mirror === undefined ? 'Controleren…' : mirror ? `${mirror.feeds.filter((f) => f.ok).length}/${mirror.feeds.length} feeds · bijgewerkt ${timeAgo(Date.parse(mirror.generatedAt))}` : 'Niet beschikbaar op deze herkomst'}>
          <Toggle on={s.useMirror} onChange={(v) => set('useMirror', v)} />
        </Row>
        <Row label="Lokale relay" sub={relay === null ? 'Controleren…' : relay ? 'Gevonden op deze server ✓' : 'Niet beschikbaar op deze herkomst'}>
          <Toggle on={s.useRelay} onChange={(v) => set('useRelay', v)} />
        </Row>
        <Field label="Eigen proxy-sjabloon (optioneel)" value={s.proxyTemplate} placeholder="https://jouw-worker.workers.dev/?url={url}" onSave={(v) => set('proxyTemplate', v)} />
      </Group>

      <Group title="Samenvattingen" footer="Lokaal: extractief, zonder AI; elke zin komt letterlijk uit de bron en er wordt niets vertaald of verzonnen. AI (optioneel): een OpenAI-compatibele API die jij zelf instelt, bijvoorbeeld een lokaal model op je pc. Alleen dan wordt artikeltekst naar dat adres gestuurd. De sleutel blijft op dit toestel en gaat niet mee in back-ups.">
        <div className="flex gap-1 p-2">
          {(['local', 'api'] as const).map((t) => (
            <button key={t} onClick={() => set('summaryProvider', t)} className={`press flex-1 rounded-xl py-2.5 text-[14px] font-medium ${s.summaryProvider === t ? 'bg-ink text-paper' : 'text-muted'}`}>{t === 'local' ? 'Lokaal' : 'AI-provider'}</button>
          ))}
        </div>
        {s.summaryProvider === 'api' && (
          <>
            <Field label="API-basis-URL" value={s.apiBaseUrl} placeholder="https://mijn-pc.local:11434/v1" onSave={(v) => set('apiBaseUrl', v)} />
            <Field label="Model" value={s.apiModel} placeholder="bv. llama3.1:8b" onSave={(v) => set('apiModel', v)} />
            <Field label="API-sleutel (optioneel)" type="password" value={s.apiKey} onSave={(v) => set('apiKey', v)} />
          </>
        )}
      </Group>

      <Group title="Opslag & back-up" footer="Alles staat in IndexedDB in deze browser. Safari kan gegevens van websites die je lang niet gebruikt opruimen; als app op het beginscherm is dat veel minder waarschijnlijk. Maak regelmatig een back-up.">
        <Row label="Gebruik" sub={`${counts.articles} artikelen · ${counts.favs} favorieten · ${counts.topics} onderwerpen`}>
          <span className="text-[13px] text-muted">{usage.usage !== undefined ? bytes(usage.usage) : '–'}{usage.quota ? ` / ${bytes(usage.quota)}` : ''}</span>
        </Row>
        <Row label="Blijvende opslag" sub={usage.persisted ? 'Toegekend door de browser' : 'Niet (of nog niet) toegekend'} />
        <Row label="Bewaartermijn" sub="Favorieten blijven altijd bewaard">
          <select value={s.retentionDays} onChange={async (e) => { await set('retentionDays', Number(e.target.value)); await cleanup(); }} className="rounded-lg bg-paper px-2 py-1.5 ring-1 ring-line">
            {[7, 14, 30, 60, 90, 365].map((d) => <option key={d} value={d}>{d} dagen</option>)}
          </select>
        </Row>
        <Row label="Volledige artikelen in back-up" sub="Uit: alleen favorieten en gelezen artikelen"><Toggle on={includeArticles} onChange={setIncludeArticles} /></Row>
        <div className="flex gap-2 p-3">
          <button onClick={() => downloadBackup(includeArticles)} className="press flex-1 rounded-xl bg-ink py-3 text-[14px] font-semibold text-paper">Exporteer</button>
          <button onClick={() => fileRef.current?.click()} className="press flex-1 rounded-xl bg-paper py-3 text-[14px] font-semibold ring-1 ring-line">Importeer</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        <div className="p-3 pt-0">
          <button onClick={async () => { if (confirm('ALLE lokale gegevens wissen? Dit kan niet ongedaan worden gemaakt.')) { await wipeAll(); location.reload(); } }} className="press w-full rounded-xl py-3 text-[14px] font-semibold text-red-500 ring-1 ring-red-500/30">Alles wissen</button>
        </div>
      </Group>

      <Group title="App & installatie">
        <Row label="Weergave" sub={isStandalone() ? 'Geïnstalleerd (standalone) ✓' : 'In de browser'} />
        <Row label="Beveiligde verbinding" sub={isSecure() ? 'HTTPS / veilige context ✓' : 'Geen HTTPS: service worker en offline werken niet'} />
        <Row label="Offline-ondersteuning" sub={'serviceWorker' in navigator ? (navigator.serviceWorker.controller ? 'Actief ✓' : 'Wordt actief na herladen') : 'Niet beschikbaar'} />
        {isIOS() && !isStandalone() && (
          <div className="px-4 py-3.5 text-[14px] leading-relaxed">
            <b>Installeren op iPhone:</b> tik in Safari op de <b>Deel</b>-knop (vierkant met pijl) → <b>Zet op beginscherm</b> → <b>Voeg toe</b>. Open NEXUS daarna via het icoon.
          </div>
        )}
      </Group>

      <Group title="Privacy" footer="NEXUS POCKET heeft geen account, analytics, tracking of cloudopslag. Je leest nieuws rechtstreeks bij de bronnen; afbeeldingen worden van de nieuwssites geladen en lokaal in de cache bewaard.">
        <Row label="Gegevens op dit toestel" sub="Artikelen, favorieten, geschiedenis, onderwerpen, instellingen" />
      </Group>
      <p className="mt-6 text-center text-[12px] text-muted">NEXUS POCKET 1.0 · volledig lokaal · {CATEGORIES.map((c) => CATEGORY_MAP[c.id].emoji).join(' ')}</p>
    </div>
  );
}
