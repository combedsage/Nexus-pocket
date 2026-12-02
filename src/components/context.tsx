import { createContext, useContext } from 'react';

export type Tab = 'home' | 'discover' | 'topics' | 'saved' | 'ask' | 'settings';
export interface AppCtx {
  tab: Tab;
  go: (t: Tab, params?: Record<string, string>) => void;
  params: Record<string, string>;
  openArticle: (id: string) => void;
  toast: (msg: string) => void;
}
export const AppContext = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(AppContext);
