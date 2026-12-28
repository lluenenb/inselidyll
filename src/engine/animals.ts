import { cellAt, HEXES, orientations, type Hex } from './board';
import { landscape, type Cell, type Kind } from './landscape';

export interface PatternCell extends Hex { kind: Kind; height?: number }
export interface AnimalCard {
  id: string;
  name: string;
  /** Das erste Feld ist der Platz des Tiers. */
  pattern: PatternCell[];
  /** Lebensraum in Worten; **fett** steht eine genaue Höhe. */
  habitat: string;
  /** Gesamtpunkte nach 1, 2, 3 … Ansiedlungen. */
  points: number[];
}

const at = (q: number, r: number, kind: Kind, height?: number): PatternCell => ({ q, r, kind, height });

export const ANIMALS: AnimalCard[] = [
  { id: 'frog', name: 'Frosch', habitat: 'Wasser neben Blumen', pattern: [at(0, 0, 'water'), at(1, 0, 'field')], points: [2, 5, 9, 14] },
  { id: 'hare', name: 'Feldhase', habitat: 'Blumen neben **Baum 1**', pattern: [at(0, 0, 'field'), at(1, 0, 'tree', 1)], points: [2, 5, 9, 14] },
  { id: 'beaver', name: 'Biber', habitat: 'Wasser mit **Baum 1** und **Baum 2**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'tree', 2), at(0, 1, 'tree', 1)], points: [5, 11, 18] },
  { id: 'kingfisher', name: 'Eisvogel', habitat: 'Wasser zwischen Wasser und **Baum 2**, in einer Linie', pattern: [at(0, 0, 'water'), at(-1, 0, 'water'), at(1, 0, 'tree', 2)], points: [5, 11, 18] },
  { id: 'marmot', name: 'Murmeltier', habitat: '**Berg 1** genau zwischen zwei Blumenfeldern', pattern: [at(0, 0, 'mountain', 1), at(-1, 0, 'field'), at(1, 0, 'field')], points: [5, 12, 20] },
  { id: 'squirrel', name: 'Eichhörnchen', habitat: '**Baum 2** neben Blumen', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'field')], points: [4, 9, 15] },
  { id: 'stork', name: 'Storch', habitat: 'Gebäude neben Wasser', pattern: [at(0, 0, 'building'), at(1, 0, 'water')], points: [4, 9, 15] },
  { id: 'bat', name: 'Fledermaus', habitat: 'Gebäude neben **Baum 2**', pattern: [at(0, 0, 'building'), at(1, 0, 'tree', 2)], points: [5, 11, 18] },
  { id: 'ibex', name: 'Steinbock', habitat: '**Berg 3** neben **Berg 1**', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'mountain', 1)], points: [8, 18] },
  { id: 'owl', name: 'Uhu', habitat: '**Baum 3** neben **Berg 2**', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'mountain', 2)], points: [9, 20] },
  { id: 'hedgehog', name: 'Igel', habitat: '**Baum 1** neben Blumen', pattern: [at(0, 0, 'tree', 1), at(1, 0, 'field')], points: [2, 5, 9, 14] },
  { id: 'otter', name: 'Otter', habitat: 'Wasser neben **Berg 1**', pattern: [at(0, 0, 'water'), at(1, 0, 'mountain', 1)], points: [3, 6, 10] },
  { id: 'bee', name: 'Biene', habitat: '**Baum 1**, versetzt zwischen zwei Blumenfeldern', pattern: [at(0, 0, 'tree', 1), at(-1, 0, 'field'), at(1, -1, 'field')], points: [4, 9, 15] },
  { id: 'swan', name: 'Schwan', habitat: 'Wasser, versetzt zwischen Wasser und Blumen', pattern: [at(0, 0, 'water'), at(-1, 0, 'water'), at(1, -1, 'field')], points: [4, 9, 15] },
  { id: 'fox', name: 'Fuchs', habitat: '**Baum 2**, versetzt zwischen Blumen und **Berg 1**', pattern: [at(0, 0, 'tree', 2), at(-1, 0, 'field'), at(1, -1, 'mountain', 1)], points: [6, 13, 21] },
  { id: 'cat', name: 'Katze', habitat: 'Gebäude mit Blumen und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'building'), at(1, 0, 'field'), at(0, 1, 'tree', 1)], points: [6, 13, 21] },
  { id: 'bear', name: 'Bär', habitat: '**Berg 2** neben **Baum 2**', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'tree', 2)], points: [6, 13, 21] },
  { id: 'eagle', name: 'Adler', habitat: '**Berg 3** neben Wasser', pattern: [at(0, 0, 'mountain', 3), at(1, 0, 'water')], points: [8, 18] },
  { id: 'woodpecker', name: 'Specht', habitat: '**Baum 3** neben **Baum 1**', pattern: [at(0, 0, 'tree', 3), at(1, 0, 'tree', 1)], points: [8, 18] },
  { id: 'deer', name: 'Reh', habitat: 'Blumen zwischen **Baum 2** und **Baum 2**, in einer Linie', pattern: [at(0, 0, 'field'), at(-1, 0, 'tree', 2), at(1, 0, 'tree', 2)], points: [10, 22] },
  { id: 'dragonfly', name: 'Libelle', habitat: 'Blumen neben Wasser', pattern: [at(0, 0, 'field'), at(1, 0, 'water')], points: [2, 5, 9, 14] },
  { id: 'duck', name: 'Ente', habitat: 'Wasser mit Blumen und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'water'), at(1, 0, 'field'), at(0, 1, 'tree', 1)], points: [4, 9, 15] },
  { id: 'turtle', name: 'Schildkröte', habitat: '**Berg 1** neben Wasser', pattern: [at(0, 0, 'mountain', 1), at(1, 0, 'water')], points: [3, 6, 10] },
  { id: 'butterfly', name: 'Schmetterling', habitat: 'Blumen, versetzt zwischen Blumen und **Baum 1**', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, -1, 'tree', 1)], points: [4, 9, 15] },
  { id: 'badger', name: 'Dachs', habitat: '**Baum 2** neben **Baum 1**', pattern: [at(0, 0, 'tree', 2), at(1, 0, 'tree', 1)], points: [4, 9, 15] },
  { id: 'wolf', name: 'Wolf', habitat: '**Baum 2**, versetzt zwischen **Baum 2** und **Berg 1**', pattern: [at(0, 0, 'tree', 2), at(-1, 0, 'tree', 2), at(1, -1, 'mountain', 1)], points: [8, 17, 27] },
  { id: 'hen', name: 'Huhn', habitat: 'Blumen, versetzt zwischen Blumen und Gebäude', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, -1, 'building')], points: [5, 11, 18] },
  { id: 'swallow', name: 'Schwalbe', habitat: 'Gebäude neben **Berg 1**', pattern: [at(0, 0, 'building'), at(1, 0, 'mountain', 1)], points: [4, 9, 15] },
  { id: 'sheep', name: 'Schaf', habitat: 'Blumen zwischen Blumen und **Berg 1**, in einer Linie', pattern: [at(0, 0, 'field'), at(-1, 0, 'field'), at(1, 0, 'mountain', 1)], points: [4, 9, 15] },
  { id: 'lynx', name: 'Luchs', habitat: '**Berg 2** mit **Berg 1** und **Baum 1**, alle drei berühren sich', pattern: [at(0, 0, 'mountain', 2), at(1, 0, 'mountain', 1), at(0, 1, 'tree', 1)], points: [7, 15, 24] },
];

const byId = new Map(ANIMALS.map((a) => [a.id, a]));
export const animal = (id: string): AnimalCard => {
  const a = byId.get(id);
  if (!a) throw new Error(`Unbekannte Tierkarte: ${id}`);
  return a;
};

/** Je Karte und Ankerfeld alle Lagen, die ganz auf dem Brett liegen (einmalig vorberechnet). */
const layouts = new Map(ANIMALS.map((a) => {
  const turned = orientations(a.pattern);
  return [a.id, HEXES.map(({ q, r }) =>
    turned.map((l) => l.map((h) => cellAt(q + h.q, r + h.r))).filter((l) => !l.includes(-1)))];
}));

type Land = ReturnType<typeof landscape>;

/** Für ein Ankerfeld die beste Übereinstimmung: Anteil erfüllter Musterfelder (1 = vollständig). */
export function matchAt(cells: Cell[], land: Land[], card: AnimalCard, anchor: number): number {
  if (cells[anchor].animal) return 0;
  let best = 0;
  for (const layout of layouts.get(card.id)![anchor]) {
    let hits = 0;
    layout.forEach((c, i) => {
      const l = land[c], want = card.pattern[i];
      if (l?.kind === want.kind && (want.height === undefined || l.height === want.height)) hits++;
    });
    if (hits > best) best = hits;
  }
  return best / card.pattern.length;
}

export function habitats(cells: Cell[], card: AnimalCard): number[] {
  const land = cells.map(landscape);
  return HEXES.map((_, i) => i).filter((i) => matchAt(cells, land, card, i) === 1);
}
