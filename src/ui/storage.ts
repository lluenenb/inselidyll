import type { Action, Game } from '../engine/game';
import type { Bots } from './bots';

/** Laufende Partie: Stand zu Beginn des Bauens und die Schritte seitdem, die man zurücknehmen kann. */
export interface Session { base: Game; actions: Action[]; /** Nur in Partien gegen den Computer. */ bots?: Bots }

const SAVE = 'hexenhain.partie.v1';
const BEST = 'hexenhain.rekord.v1';

const read = <T,>(key: string): T | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; }
};
const write = (key: string, value: unknown) => {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* ohne Speicher spielbar */ }
};

export function loadSession(): Session | null {
  // Ältere Spielstände enthielten den fertigen Stand als "game".
  const s = read<Partial<Session> & { game?: Game }>(SAVE);
  const base = s?.base ?? s?.game;
  return base ? { base, actions: s?.actions ?? [], bots: s?.bots } : null;
}
export const saveSession = (s: Session | null) => write(SAVE, s);
export const loadBest = () => read<number>(BEST) ?? 0;
export const saveBest = (n: number) => write(BEST, n);
