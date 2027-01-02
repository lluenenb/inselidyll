import { HEXES } from './board';
import { ANIMALS, PACKS, animal, habitats } from './animals';
import { canPlace, scoreLandscape, stoneCounts, type Cell, type LandscapeScore, type Stone, type Land } from './landscape';

export interface HeldCard { id: string; placed: number }
export interface Player { cells: Cell[]; cards: HeldCard[]; hand: Stone[]; building: boolean
  /** Nur beim Bauen: Wurde in diesem Zug schon ein Tier genommen? Fehlt in Zügen, die vor dieser Regel begannen. */
  took?: boolean;
}

/** `turns`: streng nacheinander, alle schauen zu. `overlap`: die nächste Person nimmt schon, während andere bauen. */
export type Mode = 'turns' | 'overlap';

/**
 * Vollständiger Spielzustand als reines JSON. Züge überlappen: `taker` nimmt als Nächstes,
 * während andere mit `building` noch bauen. So taugt dieselbe Logik für 1 bis 5 Personen.
 */
export interface Game {
  bag: Stone[];
  displays: Stone[][];
  deck: string[];
  market: string[];
  players: Player[];
  taker: number;
  round: number;
  ending: boolean;
  over: boolean;
  mode: Mode;
  /** Wie oft hintereinander Steine ohne Tier genommen wurden. */
  skipped: number;
  /** Gewählte Zusatzpakete; in älteren Partien nicht gespeichert. */
  packs?: string[];
  /** Nur Tiere aus den Paketen. */
  only?: boolean;
  land?: Land;
  /** Nur bei `turns`: bisherige Bauschritte der Person, die gerade baut, zum Zuschauen. */
  draft?: Action[];
}

export type Action =
  | { type: 'take'; display: number; card: string | null }
  /** Nachträglich ein Tier nehmen, solange man noch baut. */
  | { type: 'adopt'; card: string }
  | { type: 'place'; hand: number; cell: number }
  | { type: 'settle'; card: string; cell: number }
  | { type: 'finish' };

export const MAX_OPEN_CARDS = 4;
export const MARKET_SIZE = 5;
export const END_AT_FREE_CELLS = 2;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Zieht die nächste Karte, deren Tier nicht schon ausliegt. */
function draw(deck: string[], market: string[], avoid: string[] = []): string | undefined {
  let i = deck.findLastIndex((id) => !market.includes(id) && !avoid.includes(id));
  if (i < 0) i = deck.findLastIndex((id) => !market.includes(id));
  return i < 0 ? undefined : deck.splice(i, 1)[0];
}

export const emptyBoard = (): Cell[] => HEXES.map(() => ({ stack: [], animal: null }));

/** So viele Tierkarten sollte es mindestens geben. */
export const enoughAnimals = (playerCount: number) => playerCount * 6 + MARKET_SIZE;

export function newGame(playerCount: number, seed: number, mode: Mode = 'overlap', packs: string[] = [], only = false, land?: Land): Game {
  if (playerCount < 1 || playerCount > 5) throw new Error('1 bis 5 Personen');
  const random = rng(seed);
  const chosen = PACKS.filter((p) => packs.includes(p.id));
  const counts = { ...stoneCounts(playerCount) };
  for (const p of chosen) for (const s of Object.keys(p.stones) as Stone[]) counts[s] += p.stones[s]!;
  const bag = shuffle((Object.keys(counts) as Stone[]).flatMap((s) => Array<Stone>(counts[s]).fill(s)), random);
  // Jedes Tier gibt es nur einmal pro Partie, in zufälliger Reihenfolge.
  const extra = chosen.flatMap((p) => p.animals.map((a) => a.id)), known = ANIMALS.map((a) => a.id);
  // Ohne die Originale reichen die Tiere nicht immer für alle, dann kommen ein paar zufällige dazu.
  const mixed = only && extra.length ? [...extra, ...shuffle(known, random).slice(0, Math.max(0, enoughAnimals(playerCount) - extra.length))] : [...known, ...extra];
  const deck = shuffle(mixed, random);
  const market: string[] = [];
  while (market.length < MARKET_SIZE) market.push(draw(deck, market)!);
  return {
    bag,
    displays: Array.from({ length: 5 }, () => bag.splice(-3)),
    deck,
    market,
    players: Array.from({ length: playerCount }, () => ({ cells: emptyBoard(), cards: [], hand: [], building: false })),
    taker: 0, round: 1, ending: false, over: false, mode, skipped: 0, packs: chosen.map((p) => p.id),
    ...(only && extra.length && { only }), ...(land && land !== 'wiese' && { land }),
  };
}

export const isComplete = (c: HeldCard) => c.placed >= animal(c.id).points.length;
export const openCards = (p: Player) => p.cards.filter((c) => !isComplete(c)).length;
/** Jede Tierart höchstens einmal und höchstens vier unvollständige Karten. */
export const canAdopt = (p: Player, id: string) => openCards(p) < MAX_OPEN_CARDS && !p.cards.some((c) => c.id === id);
export const freeCells = (p: Player) => p.cells.filter((c) => c.stack.length === 0).length;

/** Am Rundenanfang wird gewartet, solange jemand noch das Spielende auslösen könnte. */
export function canTake(g: Game, who: number): boolean {
  if (g.over || g.taker !== who || g.players[who].building) return false;
  if (who === 0 && g.ending) return false;
  if (g.mode === 'turns') return g.players.every((p) => !p.building);
  return who !== 0 || g.players.every((p) => !p.building || freeCells(p) - p.hand.length > END_AT_FREE_CELLS);
}

/** Führt eine Aktion aus und gibt den neuen Zustand zurück; bei Regelverstoß `null`. */
export function apply(g: Game, who: number, a: Action): Game | null {
  const next: Game = structuredClone(g);
  const p = next.players[who];
  if (!p || g.over) return null;

  const adopt = (id: string) => {
    if (!g.market.includes(id) || !canAdopt(p, id)) return false;
    p.cards.push({ id, placed: 0 });
    const drawn = draw(next.deck, next.market);
    next.market.splice(next.market.indexOf(id), 1, ...(drawn ? [drawn] : []));
    next.skipped = 0;
    return p.took = true;
  };

  if (a.type === 'take') {
    if (!canTake(g, who) || !g.displays[a.display]?.length) return null;
    p.took = false;
    if (a.card !== null && !adopt(a.card)) return null;
    p.hand = next.displays[a.display];
    next.displays[a.display] = next.bag.splice(-3);
    if (next.bag.length === 0) next.ending = true;
    p.building = true;
    next.taker = (who + 1) % next.players.length;
    return next;
  }

  if (!p.building) return null;

  if (a.type === 'adopt') return p.took === false && adopt(a.card) ? next : null;

  if (a.type === 'place') {
    const stone = p.hand[a.hand];
    const cell = p.cells[a.cell];
    if (!stone || !cell || !canPlace(cell, stone)) return null;
    cell.stack.push(stone);
    p.hand.splice(a.hand, 1);
    return next;
  }

  if (a.type === 'settle') {
    const held = p.cards.find((c) => c.id === a.card);
    if (!held || isComplete(held) || !habitats(p.cells, animal(a.card)).includes(a.cell)) return null;
    held.placed++;
    p.cells[a.cell].animal = a.card;
    return next;
  }

  if (p.hand.length) return null;
  p.building = false;
  if (p.took === false) next.skipped = (g.skipped ?? 0) + 1;
  delete p.took;
  if (g.mode === 'turns' && next.skipped >= g.players.length) {
    // Eine ganze Runde wollte niemand ein Tier: Die Auslage wandert unter den Stapel und wird neu gezogen.
    const old = next.market;
    next.deck.unshift(...old);
    next.market = [];
    for (let i = 0; i < MARKET_SIZE; i++) { const id = draw(next.deck, next.market, old); if (id) next.market.push(id); }
    next.skipped = 0;
  }
  if (freeCells(p) <= END_AT_FREE_CELLS) next.ending = true;
  if (next.taker === 0) {
    if (next.ending) next.over = next.players.every((x) => !x.building);
    if (who === next.players.length - 1 && !next.over) next.round++;
  }
  return next;
}

export interface Score { land: LandscapeScore; animals: number; total: number }

export function score(p: Player): Score {
  const land = scoreLandscape(p.cells);
  const animals = p.cards.reduce((sum, c) => sum + (c.placed ? animal(c.id).points[c.placed - 1] : 0), 0);
  return { land, animals, total: Object.values(land).reduce((a, b) => a + b, 0) + animals };
}

/** Plätze aller Personen. Bei gleichen Punkten liegt vorn, wer mehr Tiere angesiedelt hat; ist auch das gleich, teilt man sich den Platz. */
export function placesOf(players: Player[]): number[] {
  const all = players.map((p) => ({ total: score(p).total, animals: p.cards.reduce((n, c) => n + c.placed, 0) }));
  return all.map((a) => all.filter((b) => b.total > a.total || (b.total === a.total && b.animals > a.animals)).length + 1);
}

/** Nachträglich ein Tier nehmen. Wird erst durch die Bauschritte dieses Zugs ein Platz frei, gelten sie danach als fest. */
export function adoptLate(g: Game, who: number, card: string, actions: Action[]): Game | null {
  const direct = apply(g, who, { type: 'adopt', card });
  if (direct) return direct;
  const built = actions.reduce<Game | null>((s, a) => s && apply(s, who, a), g);
  if (built) delete built.draft;
  return built && apply(built, who, { type: 'adopt', card });
}
