import { describe, expect, it } from 'vitest';
import { cellAt, HEXES, NEIGHBORS } from './board';
import { ANIMALS, animal, habitats } from './animals';
import { botFinish, botTurn } from './bot';
import { apply, canTake, emptyBoard, freeCells, newGame, score, type Game } from './game';
import { canPlace, longestRiver, riverPoints, scoreLandscape, STONE_COUNTS, type Cell, type Stone } from './landscape';

const board = (stacks: [q: number, r: number, ...s: Stone[]][]): Cell[] => {
  const b = emptyBoard();
  for (const [q, r, ...s] of stacks) b[cellAt(q, r)].stack = s;
  return b;
};
const cell = (...stack: Stone[]): Cell => ({ stack, animal: null });

describe('Brett', () => {
  it('hat 24 Felder mit gegenseitigen Nachbarn', () => {
    expect(HEXES).toHaveLength(24);
    NEIGHBORS.forEach((ns, i) => ns.forEach((n) => expect(NEIGHBORS[n]).toContain(i)));
    expect(NEIGHBORS[cellAt(0, 0)]).toHaveLength(6);
  });
  it('hat 150 Steine', () => expect(Object.values(STONE_COUNTS).reduce((a, b) => a + b)).toBe(150));
});

describe('Bauregeln', () => {
  it('Wasser und Feld nur am Boden', () => {
    expect(canPlace(cell(), 'water')).toBe(true);
    expect(canPlace(cell('rock'), 'water')).toBe(false);
    expect(canPlace(cell('water'), 'field')).toBe(false);
  });
  it('Bäume bis Höhe 3', () => {
    expect(canPlace(cell('wood', 'wood'), 'wood')).toBe(false);
    expect(canPlace(cell('wood', 'wood'), 'leaf')).toBe(true);
    expect(canPlace(cell('leaf'), 'leaf')).toBe(false);
    expect(canPlace(cell('wood', 'leaf'), 'wood')).toBe(false);
  });
  it('Berge bis Höhe 3', () => {
    expect(canPlace(cell('rock', 'rock'), 'rock')).toBe(true);
    expect(canPlace(cell('rock', 'rock', 'rock'), 'rock')).toBe(false);
    expect(canPlace(cell('wood'), 'rock')).toBe(false);
  });
  it('Gebäude auf Stamm, Grau oder Rot', () => {
    for (const s of ['wood', 'rock', 'house'] as Stone[]) expect(canPlace(cell(s), 'house')).toBe(true);
    for (const s of ['water', 'field', 'leaf'] as Stone[]) expect(canPlace(cell(s), 'house')).toBe(false);
    expect(canPlace(cell('wood', 'wood'), 'house')).toBe(false);
  });
  it('Felder mit Tier sind gesperrt', () => expect(canPlace({ stack: ['wood'], animal: 'owl' }, 'wood')).toBe(false));
});

describe('Wertung', () => {
  it('Bäume 1/4/8, kahle Stämme 0', () => {
    expect(scoreLandscape(board([[0, 0, 'leaf'], [1, 0, 'wood', 'leaf'], [2, 0, 'wood', 'wood', 'leaf'], [-3, 0, 'wood', 'wood']])).tree).toBe(13);
  });
  it('Berge nur neben Bergen', () => {
    expect(scoreLandscape(board([[0, 0, 'rock', 'rock', 'rock']])).mountain).toBe(0);
    expect(scoreLandscape(board([[0, 0, 'rock', 'rock', 'rock'], [1, 0, 'rock']])).mountain).toBe(10);
  });
  it('Fluss zählt den kürzesten Weg zwischen den Enden', () => {
    expect(longestRiver(board([[0, 0, 'water'], [1, 0, 'water'], [0, 1, 'water']]))).toBe(2);
    expect(longestRiver(board([[-3, 0, 'water'], [-2, 0, 'water'], [-1, 0, 'water'], [0, 0, 'water']]))).toBe(4);
    expect([1, 2, 6, 7, 8].map(riverPoints)).toEqual([0, 2, 15, 18, 21]);
  });
  it('nur der längste Fluss zählt', () => {
    expect(scoreLandscape(board([[-3, 0, 'water'], [-2, 0, 'water'], [0, 0, 'water'], [1, 0, 'water'], [2, 0, 'water']])).water).toBe(5);
  });
  it('Feldgruppen 3/6/8', () => {
    expect(scoreLandscape(board([[-3, 0, 'field'], [-2, 0, 'field'], [0, 0, 'field'], [1, 0, 'field'], [2, 0, 'field'], [0, -2, 'field']])).field).toBe(9);
  });
  it('Gebäude brauchen 3 verschiedene Nachbarn und Höhe 2', () => {
    const around: [number, number, ...Stone[]][] = [[1, 0, 'water'], [-1, 0, 'field'], [0, 1, 'leaf']];
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], ...around])).building).toBe(4);
    expect(scoreLandscape(board([[0, 0, 'house'], ...around])).building).toBe(0);
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], ...around, [0, -1, 'rock'], [1, -1, 'house', 'house']])).building).toBe(8 + 4); // das zweite Gebäude hat selbst 3 Nachbarn
  });
});

describe('Lebensräume', () => {
  it('30 Tiere mit eindeutigen Lebensräumen, manche teilen sich eine Landschaft', () => {
    expect(ANIMALS).toHaveLength(30);
    expect(new Set(ANIMALS.map((a) => JSON.stringify(a.pattern))).size).toBe(30);
    const pond = board([[0, 0, 'water'], [1, 0, 'field']]);
    expect(habitats(pond, animal('frog'))).toEqual([cellAt(0, 0)]);
    expect(habitats(pond, animal('dragonfly'))).toEqual([cellAt(1, 0)]);
  });
  it('versetzt ist weder Reihe noch Dreieck', () => {
    expect(habitats(board([[0, 0, 'leaf'], [-1, 0, 'field'], [1, -1, 'field']]), animal('bee'))).toHaveLength(1);
    expect(habitats(board([[0, 0, 'leaf'], [-1, 0, 'field'], [1, 0, 'field']]), animal('bee'))).toHaveLength(0);
    expect(habitats(board([[0, 0, 'leaf'], [1, 0, 'field'], [0, 1, 'field']]), animal('bee'))).toHaveLength(0);
  });
  it('erkennt gedrehte Linien und verlangt genaue Höhe', () => {
    const line = board([[0, 0, 'water'], [0, -1, 'water'], [0, 1, 'wood', 'leaf']]);
    expect(habitats(line, animal('kingfisher'))).toEqual([cellAt(0, 0)]);
    const bent = board([[0, 0, 'water'], [0, -1, 'water'], [1, 0, 'wood', 'leaf']]);
    expect(habitats(bent, animal('kingfisher'))).toEqual([]);
    expect(habitats(board([[0, 0, 'field'], [1, 0, 'wood', 'leaf']]), animal('hare'))).toEqual([]);
  });
  it('Dreieck in beiden Spiegelungen', () => {
    expect(habitats(board([[0, 0, 'water'], [1, 0, 'wood', 'leaf'], [0, 1, 'leaf']]), animal('beaver'))).toEqual([cellAt(0, 0)]);
    expect(habitats(board([[0, 0, 'water'], [1, 0, 'leaf'], [0, 1, 'wood', 'leaf']]), animal('beaver'))).toEqual([cellAt(0, 0)]);
  });
  it('ein einzelner Lebensraum hat immer genau einen Platz für das Tier', () => {
    const stack = (k: string, h = 1): Stone[] => (k === 'tree' ? [...Array<Stone>(h - 1).fill('wood'), 'leaf'] : k === 'mountain' ? Array<Stone>(h).fill('rock') : k === 'building' ? ['rock', 'house'] : [k as Stone]);
    for (const a of ANIMALS) expect([a.id, habitats(board(a.pattern.map((p) => [p.q, p.r, ...stack(p.kind, p.height)])), a)]).toEqual([a.id, [cellAt(0, 0)]]);
  });
});

function play(players: number, seed: number) {
  let g: Game = newGame(players, seed);
  const turns = Array(players).fill(0);
  for (let guard = 0; !g.over; guard++) {
    if (guard > 500) throw new Error('Partie endet nicht');
    const who = g.taker;
    const actions = botTurn(g, who);
    expect(actions).not.toBeNull();
    for (const a of actions!) { const n = apply(g, who, a); expect(n).not.toBeNull(); g = n!; }
    turns[who]++;
  }
  return { g, turns };
}

describe('Ganze Partien', () => {
  it('Zug: nehmen, bauen, beenden', () => {
    let g = newGame(1, 1);
    expect(apply(g, 0, { type: 'finish' })).toBeNull();
    g = apply(g, 0, { type: 'take', display: 0, card: g.market[0] })!;
    expect(g.market).toHaveLength(5);
    expect(g.displays[0]).toHaveLength(3);
    expect(canTake(g, 0)).toBe(false);
    expect(apply(g, 0, { type: 'finish' })).toBeNull();
  });
  it('Karten: nie doppelt in der Auslage, jede Art nur einmal pro Person', () => {
    const g = newGame(5, 3);
    expect(g.deck.length + g.market.length).toBe(60);
    expect(new Set(g.market).size).toBe(5);
    const id = g.market[0];
    let h = apply(g, 0, { type: 'take', display: 0, card: id })!;
    expect(new Set(h.market).size).toBe(5);
    h = { ...h, taker: 0, market: [id], players: h.players.map((p) => ({ ...p, building: false, hand: [] })) };
    expect(apply(h, 0, { type: 'take', display: 1, card: id })).toBeNull();
  });
  it('nacheinander: nach einer Runde ohne Tierwahl liegen neue Tiere aus, Steine nur am leeren Platz', () => {
    let g = newGame(3, 5, 'turns');
    const first = [...g.market], displays = structuredClone(g.displays);
    for (const who of [0, 1, 2]) {
      expect(g.market).toEqual(first);
      g = apply(g, who, { type: 'take', display: 1, card: null })!;
      expect(g.displays.filter((_, i) => i !== 1)).toEqual(displays.filter((_, i) => i !== 1));
      expect(canTake(g, (who + 1) % 3)).toBe(false);
      for (const a of botFinish(g, who)) g = apply(g, who, a)!;
    }
    expect(g.market).toHaveLength(5);
    expect(g.market.some((id) => first.includes(id))).toBe(false);
    expect(g.deck.length + g.market.length).toBe(30);
    const pick = g.market[2], next = apply(g, 0, { type: 'take', display: 0, card: pick })!;
    expect(next.market.filter((_, i) => i !== 2)).toEqual(g.market.filter((_, i) => i !== 2));
    expect(next.skipped).toBe(0);
  });
  it('überlappend: Person 2 nimmt, während Person 1 baut', () => {
    const g = apply(newGame(2, 1), 0, { type: 'take', display: 0, card: null })!;
    expect(canTake(g, 1)).toBe(true);
    const h = apply(g, 1, { type: 'take', display: 1, card: null })!;
    expect(h.players.every((p) => p.building)).toBe(true);
  });
  it('1 bis 5 Personen: endet regelgerecht mit gleich vielen Zügen, zu fünft höchstens 9 Runden', () => {
    for (let n = 1; n <= 5; n++) for (let seed = 1; seed <= 4; seed++) {
      const { g, turns } = play(n, seed);
      expect(new Set(turns).size).toBe(1);
      if (n === 5) expect(turns[0]).toBeLessThanOrEqual(9);
      expect(g.bag.length === 0 || g.players.some((p) => freeCells(p) <= 2)).toBe(true);
      const stones = g.bag.length + g.displays.flat().length + g.players.flatMap((p) => p.cells).reduce((s, c) => s + c.stack.length, 0);
      expect(stones).toBe(150);
      g.players.forEach((p) => expect(score(p).total).toBeGreaterThan(0));
    }
  }, 120000);
});
