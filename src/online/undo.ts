import type { Game } from '../engine/game';
import { pauseClock, resumeClock, runClock } from './clock';
import type { OnlineGame } from './protocol';

/** Wohin es zurückgeht: vor das Nehmen, oder die genommenen Steine kommen noch einmal auf die Hand. */
export type UndoTo = 'take' | 'finish';
type Kept = Pick<Game, 'displays' | 'market' | 'skipped' | 'taker' | 'round' | 'ending'>;
/** Stand vor einem Schritt. Mehr als die eigene Insel und die Mitte ändert ein Zug nicht. */
export interface Step { who: number; to: UndoTo; player: Game['players'][number]; table: Kept }
export interface Vote { who: number; to: UndoTo; yes: number[]; no: number[]; at: number }
/** Ergebnis der letzten Abstimmung, zum Ansagen. */
export interface Voted { who: number; ok: boolean; at: number }

/** Danach gilt eine Abstimmung als erledigt, damit niemand die Partie blockiert. */
export const VOTE_MS = 60_000;

const kept = ({ displays, market, skipped, taker, round, ending }: Game): Kept => ({ displays, market, skipped, taker, round, ending });

/** Merkt sich den Stand vor einem Schritt. Zurück geht es, bis die nächste Person ihren Zug beendet hat. */
export function remember(g: OnlineGame, next: OnlineGame, who: number, computer = false): OnlineGame {
  if (g.mode !== 'turns') return next;
  const step: Step = { who, to: g.players[who].building ? 'finish' : 'take', player: g.players[who], table: kept(g) };
  const steps = [...(g.steps ?? []), step];
  return { ...next, steps: next.players[who].building || computer ? steps : steps.filter((s) => s.who === who).slice(-2) };
}

const missing = <T>(all: T[], without: T[]) => { const rest = [...all]; for (const x of without) { const i = rest.indexOf(x); if (i >= 0) rest.splice(i, 1); } return rest; };
const stonesOut = (g: Game) => [...g.displays.flat(), ...g.players.flatMap((p) => [...p.hand, ...p.cells.flatMap((c) => c.stack)])];
const cardsOut = (g: Game) => [...g.market, ...g.players.flatMap((p) => p.cards.map((c) => c.id))];

/** Dreht alles bis vor den gewünschten Schritt zurück. Aufgedeckte Steine und Tiere kommen wieder oben auf den Stapel. */
export function rewind(g: OnlineGame, who: number, to: UndoTo): OnlineGame | null {
  const steps = g.steps ?? [], at = steps.findLastIndex((s) => s.who === who && s.to === to);
  if (at < 0) return null;
  const next: OnlineGame = { ...g, players: [...g.players] };
  for (const s of steps.slice(at).reverse()) { next.players[s.who] = s.player; Object.assign(next, s.table); }
  next.bag = [...g.bag, ...missing(stonesOut(g), stonesOut(next))];
  next.deck = [...g.deck, ...cardsOut(g)].filter((id) => !cardsOut(next).includes(id));
  next.steps = steps.slice(0, at);
  delete next.draft;
  return next;
}

export const voters = (g: OnlineGame, who: number) => g.players.map((_, i) => i).filter((i) => i !== who && !g.left?.includes(i) && !g.bots?.[i]);
export const votesNeeded = (g: OnlineGame, who: number) => Math.floor(voters(g, who).length / 2) + 1;

/** Beendet die Abstimmung ohne Folgen; die Uhr läuft weiter. */
export function dropVote(g: OnlineGame, now: number, voted?: Voted): OnlineGame {
  const { vote: _, ...rest } = g;
  return { ...rest, ...(voted && { voted }), ...(rest.clock && { clock: resumeClock(rest.clock, now) }) };
}

export function askVote(g: OnlineGame, who: number, to: UndoTo, now: number): OnlineGame | null {
  if (!g.steps?.some((s) => s.who === who && s.to === to)) return null;
  return tally({ ...g, vote: { who, to, yes: [], no: [], at: now }, ...(g.clock && { clock: pauseClock(g.clock, who, now) }) }, now);
}

/** Zählt aus: Mehr als die Hälfte der anderen muss zustimmen. */
export function tally(g: OnlineGame, now: number): OnlineGame {
  const v = g.vote;
  if (!v) return g;
  if (g.left?.includes(v.who)) return dropVote(g, now);
  const all = voters(g, v.who), count = (l: number[]) => l.filter((i) => all.includes(i)).length, need = votesNeeded(g, v.who);
  const ok = !all.length || count(v.yes) >= need;
  if (!ok && count(v.no) <= all.length - need) return g;
  const done = dropVote(g, now, { who: v.who, ok, at: v.at });
  if (!ok) return done;
  const back = rewind(done, v.who, v.to)!;
  return back.clock ? { ...back, clock: runClock(back, back.clock, now, v.who) } : back;
}
