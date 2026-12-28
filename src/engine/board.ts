/** Sechseckiges Brett mit 24 Feldern in Reihen von 4-5-6-5-4 (axiale Koordinaten). */
export interface Hex { q: number; r: number }

const ROWS: [r: number, from: number, to: number][] = [
  [-2, -1, 2], [-1, -2, 2], [0, -3, 2], [1, -3, 1], [2, -3, 0],
];

export const HEXES: Hex[] = ROWS.flatMap(([r, from, to]) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ q: from + i, r })));

const index = new Map(HEXES.map((h, i) => [`${h.q},${h.r}`, i]));
export const cellAt = (q: number, r: number): number => index.get(`${q},${r}`) ?? -1;

export const DIRS: Hex[] = [
  { q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }, { q: -1, r: 0 }, { q: 0, r: -1 }, { q: 1, r: -1 },
];

export const NEIGHBORS: number[][] = HEXES.map((h) =>
  DIRS.map((d) => cellAt(h.q + d.q, h.r + d.r)).filter((i) => i >= 0));

/** Mittelpunkt eines Feldes in Ebenenkoordinaten (Abstand benachbarter Felder = 1). */
export const center = (h: Hex) => ({ x: h.q + h.r / 2 + 0.5, z: h.r * Math.sqrt(3) / 2 });

/** Alle 12 Lagen eines Musters: sechs Drehungen, jeweils auch gespiegelt. */
export function orientations(cells: Hex[]): Hex[][] {
  const out: Hex[][] = [];
  for (const start of [cells, cells.map(({ q, r }) => ({ q: r, r: q }))]) {
    let cur = start;
    for (let i = 0; i < 6; i++) {
      out.push(cur);
      cur = cur.map(({ q, r }) => ({ q: -r, r: q + r }));
    }
  }
  return out;
}
