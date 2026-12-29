import { botTurn } from './bot';
import { canAdopt, type Action, type Game } from './game';

export type Level = 'easy' | 'medium' | 'hard';
/** Wie viele Auslagen und Tierkarten der Computer überhaupt beachtet. Bauen kann er immer gleich gut. */
const SIGHT: Record<Level, { displays: number; cards: number; adopts: number }> = {
  easy: { displays: 1, cards: 1, adopts: 0.45 },
  medium: { displays: 2, cards: 2, adopts: 0.8 },
  hard: { displays: 5, cards: 5, adopts: 1 },
};

/** Zug eines Computergegners. Leichtere Stufen übersehen einen Teil des Angebots. */
export function levelTurn(g: Game, who: number, level: Level, random: () => number): Action[] {
  const sight = SIGHT[level];
  const some = <T,>(list: T[], n: number) => [...list].map((x) => ({ x, r: random() })).sort((a, b) => a.r - b.r).slice(0, n).map(({ x }) => x);
  const displays = some(g.displays.flatMap((d, i) => (d.length ? [i] : [])), sight.displays);
  const cards = random() < sight.adopts ? some(g.market.filter((id) => canAdopt(g.players[who], id)), sight.cards) : [];
  return botTurn({ ...g, displays: g.displays.map((d, i) => (displays.includes(i) ? d : [])), market: cards }, who)!;
}
