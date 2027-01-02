import { expect, test } from 'vitest';
import { emptyBoard, placesOf } from '../engine/game';
import { albumStats, mergeAlbums, playersOf, type Memory } from './album';

const player = (fields: number, frogs: number) => {
  const cells = emptyBoard();
  cells.slice(0, fields).forEach((c) => c.stack.push('field'));
  return { cells, cards: frogs ? [{ id: 'frog', placed: frogs }] : [] };
};
const game = (me: number, ...players: Memory['players']): Memory => ({ date: 1, me, looks: [], packs: [], players });

test('Bei Gleichstand gewinnt, wer mehr Tiere hat, sonst teilt man sich den Platz', () => {
  const places = (...players: Memory['players']) => placesOf(playersOf(game(0, ...players)));
  // Zwei Blumenfelder bringen 5 Punkte, ein Igel auch.
  const hedgehog = { ...player(0, 0), cards: [{ id: 'hedgehog', placed: 1 }] };
  expect(places(player(2, 0), hedgehog, player(0, 0))).toEqual([2, 1, 3]);
  expect(places(player(2, 0), player(2, 0), player(0, 1))).toEqual([1, 1, 3]);
});
test('Profil zählt nur die eigene Insel', () => {
  const s = albumStats([game(0, player(2, 2)), game(1, player(0, 5), player(0, 1)), game(0, player(0, 3), player(0, 3))]);
  expect(s).toMatchObject({ games: 3, shared: 2, wins: 1, lodgers: [{ id: 'frog', n: 6 }] });
  expect(s.record).toBe(9);
});
test('Sammlungen von zwei Geräten: dieselbe Partie zählt einmal, neueste zuerst', () => {
  const a = { ...game(0, player(3, 1)), date: 10 }, b = { ...game(0, player(5, 0)), date: 30 }, c = { ...game(0, player(1, 0)), date: 20 };
  // Die Datenbank liefert die Felder in anderer Reihenfolge.
  const fromServer = { ...a, date: 12, players: a.players.map((p) => ({ cards: p.cards.map(({ id, placed }) => ({ placed, id })), cells: p.cells.map(({ stack, animal }) => ({ animal, stack })) })) };
  expect(mergeAlbums([fromServer, c], [a, b]).map((m) => m.date)).toEqual([30, 20, 12]);
});
