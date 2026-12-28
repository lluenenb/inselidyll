import { apply, type Action, type Game } from './game';

/** Letzter Bauschritt dieses Zugs auf einem Feld, oder −1. */
export const lastStepOn = (actions: Action[], cell: number) =>
  actions.findLastIndex((a) => (a.type === 'place' || a.type === 'settle') && a.cell === cell);

/**
 * Nimmt einen einzelnen Bauschritt heraus und behält die übrigen. `null`, wenn spätere Schritte darauf aufbauen.
 * `hand` ist danach die Stelle des frei gewordenen Steins (bei Tieren −1).
 */
export function withoutStep(base: Game, who: number, actions: Action[], index: number): { actions: Action[]; hand: number } | null {
  // Unter einem anderen Stein oder Tier lässt sich nichts herausziehen.
  const step = actions[index];
  if (!step || (step.type !== 'place' && step.type !== 'settle') || lastStepOn(actions, step.cell) !== index) return null;
  // Handpositionen verschieben sich, deshalb über feste Nummern der Steine rechnen.
  const left = base.players[who].hand.map((_, i) => i);
  const stones = actions.map((a) => (a.type === 'place' ? left.splice(a.hand, 1)[0] : -1));
  const hand = base.players[who].hand.map((_, i) => i);
  const kept: Action[] = [];
  let g: Game | null = base;
  for (let i = 0; i < actions.length; i++) {
    if (i === index) continue;
    let a = actions[i];
    if (a.type === 'place') { a = { ...a, hand: hand.indexOf(stones[i]) }; hand.splice(a.hand, 1); }
    g = apply(g, who, a);
    if (!g) return null;
    kept.push(a);
  }
  return { actions: kept, hand: hand.indexOf(stones[index]) };
}
