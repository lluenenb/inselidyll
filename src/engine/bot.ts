import { animal, habitats, matchAt } from './animals';
import { HEXES } from './board';
import { apply, canAdopt, canTake, isComplete, score, type Action, type Game, type Player } from './game';
import { canPlace, landscape } from './landscape';

/** Punkte plus geschätzter Wert angefangener Lebensräume und freier Felder. */
function outlook(p: Player): number {
  let v = score(p).total;
  const land = p.cells.map(landscape);
  for (const held of p.cards) {
    if (isComplete(held)) continue;
    const card = animal(held.id);
    const gain = card.points[held.placed] - (card.points[held.placed - 1] ?? 0);
    const best = Math.max(...HEXES.map((_, i) => matchAt(p.cells, land, card, i)));
    v += gain * best * 0.55;
  }
  for (const c of p.cells) {
    if (!c.stack.length) v += 0.7;
    const top = c.stack[c.stack.length - 1];
    if (!c.animal && top === 'wood') v += c.stack.length * 1.3;
    if (!c.animal && top === 'rock' && c.stack.length < 3) v += 0.8;
    if (top === 'house' && c.stack.length === 1) v += 0.8;
  }
  return v;
}

function buildGreedy(g: Game, who: number): { game: Game; actions: Action[] } {
  const actions: Action[] = [];
  const run = (a: Action) => { g = apply(g, who, a)!; actions.push(a); };
  const settleAll = () => {
    for (const held of g.players[who].cards) {
      while (!isComplete(g.players[who].cards.find((c) => c.id === held.id)!)) {
        const spot = habitats(g.players[who].cells, animal(held.id))[0];
        if (spot === undefined) break;
        run({ type: 'settle', card: held.id, cell: spot });
      }
    }
  };
  while (g.players[who].hand.length) {
    const p = g.players[who];
    let best: { v: number; a: Action } | null = null;
    p.hand.forEach((stone, hand) => p.cells.forEach((cell, i) => {
      if (!canPlace(cell, stone)) return;
      cell.stack.push(stone);
      const v = outlook(p);
      cell.stack.pop();
      if (!best || v > best.v) best = { v, a: { type: 'place', hand, cell: i } };
    }));
    run(best!.a);
    settleAll();
  }
  return { game: g, actions };
}

/** Kompletter Zug eines gierigen Computergegners. */
export function botTurn(g: Game, who: number): Action[] | null {
  if (!canTake(g, who)) return null;
  let best: { v: number; actions: Action[] } | null = null;
  const cards: (string | null)[] = [null, ...g.market.filter((id) => canAdopt(g.players[who], id))];
  g.displays.forEach((d, display) => {
    if (!d.length) return;
    for (const card of cards) {
      const take: Action = { type: 'take', display, card };
      const { game, actions } = buildGreedy(apply(g, who, take)!, who);
      const v = outlook(game.players[who]) + (card ? 1.5 : 0);
      if (!best || v > best.v) best = { v, actions: [take, ...actions, { type: 'finish' }] };
    }
  });
  return best!.actions;
}

/** Beendet einen angefangenen Zug für eine Person, die nicht mehr da ist. */
export function botFinish(g: Game, who: number): Action[] {
  return [...buildGreedy(g, who).actions, { type: 'finish' }];
}

/** Zufälliger Zug, wenn die Zeit abgelaufen ist: irgendwelche Steine, kein Tier, irgendwohin, wo es erlaubt ist. */
export function randomTurn(g: Game, who: number, pick: (n: number) => number): Action[] {
  const actions: Action[] = [];
  const run = (a: Action) => { g = apply(g, who, a)!; actions.push(a); };
  if (!g.players[who].building) {
    const full = g.displays.flatMap((d, i) => (d.length ? [i] : []));
    run({ type: 'take', display: full[pick(full.length)], card: null });
  }
  while (g.players[who].hand.length) {
    const p = g.players[who], hand = pick(p.hand.length);
    const cells = p.cells.flatMap((c, i) => (canPlace(c, p.hand[hand]) ? [i] : []));
    run({ type: 'place', hand, cell: cells[pick(cells.length)] });
  }
  run({ type: 'finish' });
  return actions;
}
