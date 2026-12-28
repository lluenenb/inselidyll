import { describe, expect, it } from 'vitest';
import { apply, newGame, type Action, type Game } from './game';
import { lastStepOn, withoutStep } from './revise';

const start = (hand: Game['players'][0]['hand'], card: string | null = null): Game => {
  const g = newGame(1, 1);
  g.players[0] = { ...g.players[0], hand, building: true, cards: card ? [{ id: card, placed: 0 }] : [] };
  return g;
};
const place = (hand: number, cell: number): Action => ({ type: 'place', hand, cell });
const run = (g: Game, as: Action[]) => as.reduce<Game | null>((s, a) => s && apply(s, 0, a), g);

describe('Steine verschieben', () => {
  it('nimmt einen beliebigen Stein heraus und behält die anderen', () => {
    const g = start(['water', 'field', 'rock']);
    const as = [place(0, 3), place(1, 5), place(0, 7)]; // Wasser→3, Berg→5, Blumen→7
    const r = withoutStep(g, 0, as, lastStepOn(as, 3))!;
    const after = run(g, r.actions)!.players[0];
    expect(after.hand[r.hand]).toBe('water');
    expect([after.cells[3].stack, after.cells[5].stack, after.cells[7].stack]).toEqual([[], ['rock'], ['field']]);
  });
  it('nur der oberste Stein eines Stapels lässt sich lösen', () => {
    const g = start(['wood', 'leaf', 'rock']);
    const as = [place(0, 3), place(0, 3)];
    expect(withoutStep(g, 0, as, 0)).toBeNull();
    expect(lastStepOn(as, 3)).toBe(1);
    expect(withoutStep(g, 0, as, 1)!.actions).toEqual([place(0, 3)]);
  });
  it('ein Stein bleibt, solange ein Tier ihn braucht; das Tier selbst lässt sich lösen', () => {
    const g = start(['water', 'field', 'rock'], 'frog');
    const as: Action[] = [place(0, 10), place(0, 11), { type: 'settle', card: 'frog', cell: 10 }];
    expect(run(g, as)).not.toBeNull();
    expect(withoutStep(g, 0, as, 1)).toBeNull();
    expect(withoutStep(g, 0, as, lastStepOn(as, 10))).toEqual({ actions: as.slice(0, 2), hand: -1 });
  });
});
