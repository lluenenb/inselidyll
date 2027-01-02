import { botFinish, botTurn } from './bot';
import { think, type Effort } from './brain';
import { canAdopt, type Action, type Game } from './game';

export type Level = 'easy' | 'medium' | 'hard' | 'master';
/** „Leicht“ beachtet nur einen Teil der Auslagen und Tierkarten. */
const SIGHT = { displays: 1, cards: 1, adopts: 0.45 };
/** „Schwer“ baut in allen Reihenfolgen, „Meister“ spielt seine besten Züge zusätzlich in Gedanken ein paar Runden weiter. */
const EFFORT: Record<'hard' | 'master', Effort> = {
  hard: { width: 6, tries: 1, futures: 0 },
  master: { width: 10, tries: 12, futures: 200, depth: 3, trust: 3, ms: 1500 },
};

/** Zug eines Computergegners, auch wenn er schon Steine in der Hand hat. `ms`: Höchstens so lange denkt „Meister“ voraus. */
export function levelTurn(g: Game, who: number, level: Level, random: () => number, ms = EFFORT.master.ms): Action[] {
  if (level === 'hard' || level === 'master') return think(g, who, { ...EFFORT[level], ms, ...(ms! < 1000 && { width: 8, tries: 8 }) }, random);
  if (g.players[who].building) return botFinish(g, who);
  if (level === 'medium') return botTurn(g, who)!;
  const some = <T,>(list: T[], n: number) => [...list].map((x) => ({ x, r: random() })).sort((a, b) => a.r - b.r).slice(0, n).map(({ x }) => x);
  const displays = some(g.displays.flatMap((d, i) => (d.length ? [i] : [])), SIGHT.displays);
  const cards = random() < SIGHT.adopts ? some(g.market.filter((id) => canAdopt(g.players[who], id)), SIGHT.cards) : [];
  return botTurn({ ...g, displays: g.displays.map((d, i) => (displays.includes(i) ? d : [])), market: cards }, who)!;
}
