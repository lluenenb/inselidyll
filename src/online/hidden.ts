import { ANIMALS, PACKS } from '../engine/animals';
import type { Game } from '../engine/game';
import { stoneCounts, type Stone } from '../engine/landscape';

/**
 * Was noch im Beutel und im Kartenstapel liegen kann, aus dem Sichtbaren geschlossen, so wie man am Tisch mitzählt.
 * Die Reihenfolge bleibt unbekannt. Im Browser sind Beutel und Stapel eines Raums leer, ein Computergegner braucht sie aber zum Auswürfeln.
 */
export function guessHidden<G extends Game>(g: G): G {
  const packs = PACKS.filter((p) => g.packs?.includes(p.id)), left: Record<Stone, number> = { ...stoneCounts(g.players.length) };
  for (const p of packs) for (const s of Object.keys(p.stones) as Stone[]) left[s] += p.stones[s]!;
  for (const s of [...g.displays.flat(), ...g.players.flatMap((p) => [...p.hand, ...p.cells.flatMap((c) => c.stack)])]) left[s]--;
  const seen = new Set([...g.market, ...g.players.flatMap((p) => p.cards.map((c) => c.id))]);
  const cards = [...(g.only ? [] : ANIMALS), ...packs.flatMap((p) => p.animals)].map((a) => a.id);
  return { ...g, bag: (Object.keys(left) as Stone[]).flatMap((s) => Array<Stone>(Math.max(0, left[s])).fill(s)), deck: cards.filter((id) => !seen.has(id)) };
}
