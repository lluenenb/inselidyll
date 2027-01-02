import { expect, test } from 'vitest';
import { animal, habitats, PACKS } from './animals';
import { judge, readMind } from './brain';
import { apply, isComplete, newGame, score } from './game';
import { levelTurn, type Level } from './levels';

test('Computergegner jeder Stufe ziehen immer gültig, bis die Partie vorbei ist', () => {
  let s = 5;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647, levels: Level[] = ['easy', 'medium', 'hard', 'master', 'hard'];
  let g = newGame(5, 3, 'turns', ['thailand']);
  while (!g.over) {
    const who = g.taker;
    for (const a of levelTurn(g, who, levels[who], random)) {
      const next = apply(g, who, a);
      expect(next).not.toBeNull();
      g = next!;
    }
  }
  expect(g.over).toBe(true);
}, 30000);

test('Die schnelle Rechnung der starken Gegner zählt genau wie die Regeln', () => {
  let s = 11;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 6; n++) {
    let g = newGame(3, n, 'turns', PACKS.map((p) => p.id), n % 2 > 0);
    while (!g.over) {
      const who = g.taker;
      g = levelTurn(g, who, n % 3 ? 'hard' : 'easy', random).reduce((x, a) => apply(x, who, a)!, g);
      const p = g.players[who];
      expect(judge(readMind(p.cells, p.cards), 0)).toBe(score(p).total);
    }
  }
}, 30000);

test('Starke Gegner lassen am Ende ihres Zugs kein Tier stehen, das einziehen könnte', () => {
  for (let n = 0; n < 4; n++) {
    let g = newGame(3, 300 + n, 'turns', ['nordpol']);
    while (!g.over) {
      const who = g.taker;
      g = levelTurn(g, who, 'hard', Math.random).reduce((x, a) => apply(x, who, a)!, g);
      const p = g.players[who];
      for (const c of p.cards) if (!isComplete(c)) expect(habitats(p.cells, animal(c.id))).toEqual([]);
    }
  }
}, 30000);

test('Ein angefangener Zug wird gültig zu Ende gebaut', () => {
  for (const level of ['easy', 'medium', 'hard', 'master'] as Level[]) {
    const g = apply(newGame(2, 4, 'turns'), 0, { type: 'take', display: 2, card: null })!;
    const done = levelTurn(g, 0, level, Math.random).reduce((x, a) => apply(x, 0, a)!, g);
    expect(done.players[0].building).toBe(false);
  }
});

test('Jede Stufe ist im Schnitt stärker als die davor', () => {
  let s = 77;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647, levels: Level[] = ['easy', 'medium', 'hard'], sum = [0, 0, 0];
  for (let n = 0; n < 12; n++) {
    let g = newGame(3, 50 + n, 'turns');
    while (!g.over) { const who = g.taker; g = levelTurn(g, who, levels[(who + n) % 3], random).reduce((x, a) => apply(x, who, a)!, g); }
    g.players.forEach((p, i) => { sum[(i + n) % 3] += score(p).total; });
  }
  expect(sum[0]).toBeLessThan(sum[1]);
  expect(sum[1]).toBeLessThan(sum[2]);
}, 60000);
