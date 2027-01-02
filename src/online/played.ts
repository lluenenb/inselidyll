import { isActive } from './clock';
import { pausedBy, type OnlineGame } from './protocol';

/** Verbrauchte Spielzeit je Person. `from` ist der Zeitpunkt, seit dem ihre Zeit gerade läuft. */
export interface Played { ms: number[]; from: (number | null)[] }

export const newPlayed = (n: number): Played => ({ ms: Array(n).fill(0), from: Array(n).fill(null) });

/** Nach jeder Änderung: Wer nicht mehr dran ist, bekommt die Zeit gutgeschrieben, wer neu dran ist, startet. In Pausen und Abstimmungen steht sie. */
export function countPlayed(g: OnlineGame, now: number): OnlineGame {
  const p = g.played;
  if (!p) return g;
  const run = g.players.map((_, i) => !g.vote && !pausedBy(g) && !g.left?.includes(i) && !g.bots?.[i] && isActive(g, i));
  return { ...g, played: { ms: p.ms.map((t, i) => (p.from[i] !== null && !run[i] ? t + Math.max(0, now - p.from[i]!) : t)), from: run.map((r, i) => (r ? p.from[i] ?? now : null)) } };
}
export const playedMs = (p: Played, who: number, now: number) => p.ms[who] + (p.from[who] === null ? 0 : Math.max(0, now - p.from[who]!));
