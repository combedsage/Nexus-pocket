import { getSettings } from '../db/settings';
import { runUpdate } from './engine';

/**
 * Updates zolang de app ACTIEF is: bij openen, bij terugkeren naar de app en periodiek op de voorgrond.
 * iOS staat geen gegarandeerde achtergrond-updates toe voor web-apps; dat wordt hier dan ook niet geprobeerd.
 */
export function startScheduler() {
  const check = async (reason: 'open' | 'visible' | 'tick' | 'online') => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    const s = await getSettings();
    if (!s.onboarded) return; // eerste update start vanuit het welkomstscherm
    const age = Date.now() - (s.lastUpdate || 0);
    const due = reason === 'open' || reason === 'online' ? s.refreshOnOpen && age > 5 * 60_000 : age > s.refreshMinutes * 60_000;
    if (due || !s.lastUpdate) runUpdate();
  };
  check('open');
  const timer = setInterval(() => check('tick'), 60_000);
  const vis = () => check('visible');
  const onl = () => check('online');
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('online', onl);
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', onl); };
}
