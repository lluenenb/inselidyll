import { describe, expect, it } from 'vitest';
import { cellAt, HEXES, NEIGHBORS, orientations } from './board';
import { ANIMALS, animal, habitats, PACKS } from './animals';
import { botFinish, botTurn } from './bot';
import { adoptLate, apply, canTake, emptyBoard, freeCells, newGame, score, type Action, type Game } from './game';
import { canPlace, longestRiver, riverPoints, scoreLandscape, stoneCounts, type Cell, type Stone, buildingScores } from './landscape';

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
  it('hat bis zu dritt 150 Steine, zu viert 180, zu fünft 225', () => expect([1, 2, 3, 4, 5].map((n) => Object.values(stoneCounts(n)).reduce((a, b) => a + b))).toEqual([150, 150, 150, 180, 225]));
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

describe('Stapeln', () => {
  it('es entstehen nur die 14 erlaubten Stapel', () => {
    const seen = new Set<string>(), open: Stone[][] = [[]];
    for (const stack of open) for (const s of ['wood', 'leaf', 'rock', 'water', 'field', 'house'] as Stone[]) {
      const next = [...stack, s];
      if (!canPlace({ stack, animal: null }, s) || seen.has(next.join())) continue;
      seen.add(next.join()); open.push(next);
    }
    expect([...seen].sort()).toEqual(['water', 'field', 'leaf', 'wood', 'wood,wood', 'wood,leaf', 'wood,wood,leaf', 'rock', 'rock,rock', 'rock,rock,rock', 'house', 'wood,house', 'rock,house', 'house,house'].sort());
  });
});

describe('Wertung', () => {
  it('Bäume 1/3/7, kahle Stämme 0', () => {
    expect(scoreLandscape(board([[0, 0, 'leaf'], [1, 0, 'wood', 'leaf'], [2, 0, 'wood', 'wood', 'leaf'], [-3, 0, 'wood', 'wood']])).tree).toBe(11);
  });
  it('Berge nur neben Bergen', () => {
    expect(scoreLandscape(board([[0, 0, 'rock', 'rock', 'rock']])).mountain).toBe(0);
    expect(scoreLandscape(board([[0, 0, 'rock', 'rock', 'rock'], [1, 0, 'rock']])).mountain).toBe(8);
  });
  it('Fluss zählt den kürzesten Weg zwischen den Enden', () => {
    expect(longestRiver(board([[0, 0, 'water'], [1, 0, 'water'], [0, 1, 'water']]))).toBe(2);
    expect(longestRiver(board([[-3, 0, 'water'], [-2, 0, 'water'], [-1, 0, 'water'], [0, 0, 'water']]))).toBe(4);
    expect(longestRiver(board([]))).toBe(0);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 15, 23].map(riverPoints)).toEqual([0, 2, 5, 8, 11, 15, 19, 23, 51, 83]);
  });
  it('nur der längste Fluss zählt', () => {
    expect(scoreLandscape(board([[-3, 0, 'water'], [-2, 0, 'water'], [0, 0, 'water'], [1, 0, 'water'], [2, 0, 'water']])).water).toBe(5);
  });
  it('Je Blumengruppe ab zwei Feldern 5', () => {
    expect(scoreLandscape(board([[-3, 0, 'field'], [-2, 0, 'field'], [0, 0, 'field'], [1, 0, 'field'], [2, 0, 'field'], [0, -2, 'field']])).field).toBe(10);
  });
  it('Gebäude brauchen 3 verschiedene Nachbarn und Höhe 2', () => {
    const around: [number, number, ...Stone[]][] = [[1, 0, 'water'], [-1, 0, 'field'], [0, 1, 'leaf']];
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], ...around])).building).toBe(5);
    expect(scoreLandscape(board([[0, 0, 'house'], ...around])).building).toBe(0);
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], [1, 0, 'leaf'], [-1, 0, 'wood']])).building).toBe(0);
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], [1, 0, 'leaf'], [-1, 0, 'wood'], [0, 1, 'house']])).building).toBe(5); // Krone, Stamm und Rot sind drei Arten
    expect(scoreLandscape(board([[0, 0, 'rock', 'house'], ...around, [0, -1, 'rock'], [1, -1, 'house', 'house']])).building).toBe(5 + 5); // das zweite Gebäude hat selbst 3 Nachbarn
  });
});

describe('Lebensräume', () => {
  it('32 Tiere mit eindeutigen Lebensräumen, manche teilen sich eine Landschaft', () => {
    expect(ANIMALS).toHaveLength(32);
    expect(new Set(ANIMALS.map((a) => JSON.stringify(a.pattern))).size).toBe(32);
    const pond = board([[0, 0, 'water'], [1, 0, 'leaf']]);
    expect(habitats(pond, animal('frog'))).toEqual([cellAt(0, 0)]);
    expect(habitats(board([[0, 0, 'leaf'], [1, 0, 'field']]), animal('ladybird'))).toEqual([cellAt(1, 0)]);
  });
  it('versetzt ist weder Reihe noch Dreieck', () => {
    const maus = (q: number, r: number, p: number, t: number) => habitats(board([[0, 0, 'rock', 'house'], [q, r, 'field'], [p, t, 'field']]), animal('mouse'));
    expect(maus(-1, 0, 1, -1)).toHaveLength(1);
    expect(maus(-1, 0, 1, 0)).toHaveLength(0);
    expect(maus(1, 0, 0, 1)).toHaveLength(0);
  });
  it('Reihen in jeder Richtung, das Tier sitzt am Ende, Höhen genau', () => {
    expect(habitats(board([[0, 1, 'water'], [0, 0, 'water'], [0, -1, 'wood', 'wood', 'leaf']]), animal('crocodile'))).toEqual([cellAt(0, 1)]);
    expect(habitats(board([[1, 0, 'water'], [0, 0, 'water'], [0, -1, 'wood', 'wood', 'leaf']]), animal('crocodile'))).toEqual([]);
    expect(habitats(board([[0, 1, 'water'], [0, 0, 'water'], [0, -1, 'wood', 'leaf']]), animal('crocodile'))).toEqual([]);
    expect(habitats(board([[0, 0, 'wood', 'leaf'], [1, 0, 'field']]), animal('ladybird'))).toEqual([]);
  });
  it('Raute: drei Felder im Bogen um das Tier', () => {
    expect(habitats(board([[0, 0, 'field'], [1, 0, 'water'], [0, 1, 'water'], [-1, 1, 'water']]), animal('raccoon'))).toEqual([cellAt(0, 0)]);
    expect(habitats(board([[0, 0, 'field'], [1, 0, 'water'], [0, 1, 'water'], [-1, 0, 'water']]), animal('raccoon'))).toEqual([]);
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
    expect(g.deck.length + g.market.length).toBe(ANIMALS.length);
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
    expect(g.deck.length + g.market.length).toBe(32);
    const pick = g.market[2], next = apply(g, 0, { type: 'take', display: 0, card: pick })!;
    expect(next.market.filter((_, i) => i !== 2)).toEqual(g.market.filter((_, i) => i !== 2));
    expect(next.skipped).toBe(0);
  });
  it('nachträglich ein Tier: einmal pro Zug, und erst der ganze Zug ohne Tier zählt als Auslassen', () => {
    const g = apply(newGame(2, 9, 'turns'), 0, { type: 'take', display: 0, card: null })!, [a, b] = g.market;
    const late = apply(g, 0, { type: 'adopt', card: a })!;
    expect(late.players[0].cards).toEqual([{ id: a, placed: 0 }]);
    expect(late.market).toHaveLength(5);
    expect(late.market).not.toContain(a);
    expect(apply(late, 0, { type: 'adopt', card: b })).toBeNull();
    expect(apply(g, 1, { type: 'adopt', card: b })).toBeNull();
    const done = botFinish(late, 0).reduce((x, y) => apply(x, 0, y)!, late), none = botFinish(g, 0).reduce((x, y) => apply(x, 0, y)!, g);
    expect([done.skipped, none.skipped]).toEqual([0, 1]);
    expect(done.players[0].took).toBeUndefined();
    const with1 = apply(newGame(2, 9, 'turns'), 0, { type: 'take', display: 0, card: a })!;
    expect(apply(with1, 0, { type: 'adopt', card: b })).toBeNull();
  });
  it('wird beim Bauen eine von vier Karten voll, ist danach Platz für ein neues Tier', () => {
    const g = newGame(1, 4), p = g.players[0];
    p.cards = ['bat', 'bear', 'trout', 'frog'].map((id) => ({ id, placed: id === 'frog' ? animal('frog').points.length - 1 : 0 }));
    p.cells[0].stack = ['water'];
    g.displays[0] = ['leaf', 'leaf', 'leaf'];
    g.market = ['duck', 'mouse', 'ray', 'hare', 'koala'];
    const t = apply(g, 0, { type: 'take', display: 0, card: null })!, near = NEIGHBORS[0][0];
    expect(adoptLate(t, 0, 'duck', [])).toBeNull();
    const steps: Action[] = [{ type: 'place', hand: 0, cell: near }, { type: 'settle', card: 'frog', cell: 0 }];
    const next = adoptLate(t, 0, 'duck', steps)!;
    expect(next.players[0].hand).toHaveLength(2);
    expect(next.players[0].cards).toHaveLength(5);
  });
  it('Zusatzpaket: kommt nur auf Wunsch dazu, jedes Tier einmal', () => {
    const plain = newGame(5, 3), extra = newGame(5, 3, 'turns', ['thailand', 'gibtsnicht']);
    const ids = (g: Game) => [...g.deck, ...g.market];
    expect(ids(plain)).not.toContain('elephant');
    const solo = newGame(1, 1, 'overlap', ['thailand']), stones = [...solo.bag, ...solo.displays.flat()], ohne = newGame(1, 1);
    expect(stones.length).toBe(162);
    expect(['rock', 'wood', 'leaf'].map((s) => stones.filter((x) => x === s).length)).toEqual([33, 32, 27]);
    expect([...ohne.bag, ...ohne.displays.flat()].length).toBe(150);
    expect(extra.packs).toEqual(['thailand']);
    expect(new Set(ids(extra)).size).toBe(ANIMALS.length + 8);
    expect(ids(extra)).toContain('elephant');
  });
  it('überlappend: Person 2 nimmt, während Person 1 baut', () => {
    const g = apply(newGame(2, 1), 0, { type: 'take', display: 0, card: null })!;
    expect(canTake(g, 1)).toBe(true);
    const h = apply(g, 1, { type: 'take', display: 1, card: null })!;
    expect(h.players.every((p) => p.building)).toBe(true);
  });
  it('1 bis 5 Personen: endet regelgerecht mit gleich vielen Zügen', () => {
    for (let n = 1; n <= 5; n++) for (let seed = 1; seed <= 4; seed++) {
      const { g, turns } = play(n, seed);
      expect(new Set(turns).size).toBe(1);
      expect(g.bag.length === 0 || g.players.some((p) => freeCells(p) <= 2)).toBe(true);
      const stones = g.bag.length + g.displays.flat().length + g.players.flatMap((p) => p.cells).reduce((s, c) => s + c.stack.length, 0);
      expect(stones).toBe(Object.values(stoneCounts(n)).reduce((a, b) => a + b));
      g.players.forEach((p) => expect(score(p).total).toBeGreaterThan(0));
    }
  }, 120000);
});

describe('Rauchender Schornstein', () => {
  it('genau dann, wenn das Gebäude Punkte bringt, auch mit Tier darauf', () => {
    const cells = emptyBoard(), at = NEIGHBORS.findIndex((n) => n.length === 6), [a, b, c] = NEIGHBORS[at];
    cells[a].stack = ['water']; cells[b].stack = ['field'];
    cells[c].stack = ['wood']; expect(buildingScores(cells, at)).toBe(false);
    cells[at].stack = ['house']; expect(buildingScores(cells, at)).toBe(false);
    cells[at].stack = ['wood', 'house']; cells[at].animal = 'duck'; expect(buildingScores(cells, at)).toBe(true);
    cells[c].stack = ['field']; expect(buildingScores(cells, at)).toBe(false);
  });
});

describe('Zusatzpakete', () => {
  const all = [...ANIMALS, ...PACKS.flatMap((p) => p.animals)];
  const shape = (o: { q: number; r: number }[], a: (typeof all)[number]) => o.map((c, i) => `${c.q},${c.r},${a.pattern[i].kind}${a.pattern[i].height ?? ''}`).sort().join('|');
  it('kein Lebensraum reicht für mehrere Tiere derselben Karte auf denselben Steinen', () => {
    for (const a of all) {
      const ways = orientations(a.pattern) as { q: number; r: number }[][], home = ways[0], same = shape(home, a);
      expect(home.filter((c) => ways.some((w) => shape(w.map((x) => ({ q: x.q + c.q, r: x.r + c.r })), a) === same)), a.name).toHaveLength(1);
    }
  });
  it('jede Karte hat ein eigenes Muster, einen eigenen Namen und steigende Punkte', () => {
    const key = (a: (typeof all)[number]) => (orientations(a.pattern) as { q: number; r: number }[][]).map((w) => { const q = Math.min(...w.map((c) => c.q)), r = Math.min(...w.map((c) => c.r)); return shape(w.map((c) => ({ q: c.q - q, r: c.r - r })), a); }).sort()[0];
    expect(new Set(all.map(key)).size).toBe(all.length);
    expect(new Set(all.map((a) => a.name)).size).toBe(all.length);
    for (const a of all) expect([...a.points].sort((x, y) => x - y)).toEqual(a.points);
  });
  it('nur neue Tiere: ohne Originale, außer sie reichen nicht für alle', () => {
    const ids = (g: Game) => [...g.deck, ...g.market], own = new Set(ANIMALS.map((a) => a.id)), old = (g: Game) => ids(g).filter((id) => own.has(id)).length;
    const packs = PACKS.map((p) => p.id);
    expect(old(newGame(5, 2, 'turns', packs, true))).toBe(0);
    expect(old(newGame(2, 2, 'turns', ['heimat', 'magie'], true))).toBe(1);
    expect(ids(newGame(5, 2, 'turns', ['heimat', 'magie'], true))).toHaveLength(35);
    expect(old(newGame(2, 2, 'turns', [], true))).toBe(32);
    expect(newGame(2, 2, 'turns', [], false, 'winter').land).toBe('winter');
    expect(newGame(2, 2, 'turns', [], false, 'wiese').land).toBeUndefined();
  });
  it('beide Pakete zusammen bringen 16 Tiere und 24 Steine', () => {
    const g = newGame(2, 5, 'turns', ['thailand', 'heimat']), plain = newGame(2, 5);
    expect(g.deck.length + g.market.length).toBe(48);
    expect(g.bag.length - plain.bag.length).toBe(24);
  });
});
