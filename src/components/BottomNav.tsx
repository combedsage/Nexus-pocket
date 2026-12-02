import { useApp, type Tab } from './context';
import { IconBookmark, IconCompass, IconGear, IconHome, IconSpark, IconTarget } from './Icons';

const ITEMS: { id: Tab; label: string; Icon: typeof IconHome }[] = [
  { id: 'home', label: 'Briefing', Icon: IconHome },
  { id: 'discover', label: 'Ontdek', Icon: IconCompass },
  { id: 'topics', label: 'Onderwerpen', Icon: IconTarget },
  { id: 'saved', label: 'Bewaard', Icon: IconBookmark },
  { id: 'ask', label: 'Ask', Icon: IconSpark },
  { id: 'settings', label: 'Instellingen', Icon: IconGear },
];

export function BottomNav() {
  const { tab, go } = useApp();
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-30 border-t border-line/70 pb-safe">
      <div className="mx-auto flex max-w-xl">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button key={id} onClick={() => go(id)} aria-current={active ? 'page' : undefined}
              className={`press flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 text-[10px] font-medium transition-colors ${active ? 'text-accent' : 'text-muted'}`}>
              <Icon width={23} height={23} strokeWidth={active ? 2.2 : 1.7} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
