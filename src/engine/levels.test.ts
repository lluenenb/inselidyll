import { expect, test } from 'vitest';
import { apply, newGame } from './game';
import { levelTurn, type Level } from './levels';

test('Computergegner jeder Stufe ziehen immer gültig, bis die Partie vorbei ist', () => {
  let s = 5;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647, levels: Level[] = ['easy', 'medium', 'hard', 'easy', 'medium'];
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
