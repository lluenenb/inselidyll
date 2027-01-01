import { NEIGHBORS } from './board';

export type Stone = 'wood' | 'leaf' | 'rock' | 'water' | 'field' | 'house';
/** Aussehen der ganzen Partie. An den Regeln ändert es nichts. */
export const LANDS = ['wiese', 'winter', 'strand', 'magie'] as const;
export type Land = (typeof LANDS)[number];
export type Kind = 'tree' | 'mountain' | 'water' | 'field' | 'building';
/** `animal` ist die Kartennummer des angesiedelten Tiers; das Feld ist dann gesperrt. */
export interface Cell { stack: Stone[]; animal: string | null }

export const STONE_COUNTS: Record<Stone, number> = {
  water: 28, rock: 28, wood: 28, leaf: 24, field: 24, house: 18,
};
/** Zu viert und zu fünft reichen 150 Steine nicht für volle Inseln; die Mischung bleibt gleich. */
export const stoneCounts = (players: number): Record<Stone, number> =>
  players >= 5 ? { water: 42, rock: 42, wood: 42, leaf: 36, field: 36, house: 27 }
    : players === 4 ? { water: 34, rock: 34, wood: 34, leaf: 28, field: 28, house: 22 } : STONE_COUNTS;

export function canPlace(cell: Cell, stone: Stone): boolean {
  if (cell.animal) return false;
  const s = cell.stack;
  if (s.length === 0) return true;
  switch (stone) {
    case 'water':
    case 'field': return false;
    case 'wood': return s.length === 1 && s[0] === 'wood';
    case 'leaf': return s.length <= 2 && s.every((x) => x === 'wood');
    case 'rock': return s.length <= 2 && s.every((x) => x === 'rock');
    case 'house': return s.length === 1 && (s[0] === 'wood' || s[0] === 'rock' || s[0] === 'house');
  }
}

/** Fertige Landschaft eines Feldes. Kahle Stämme und einzelne rote Steine zählen noch nicht. */
export function landscape(cell: Cell): { kind: Kind; height: number } | null {
  const s = cell.stack;
  const top = s[s.length - 1];
  if (top === 'leaf') return { kind: 'tree', height: s.length };
  if (top === 'rock') return { kind: 'mountain', height: s.length };
  if (top === 'water') return { kind: 'water', height: 1 };
  if (top === 'field') return { kind: 'field', height: 1 };
  if (top === 'house' && s.length === 2) return { kind: 'building', height: 2 };
  return null;
}

export const TREE_POINTS = [0, 1, 3, 7];
export const MOUNTAIN_POINTS = [0, 1, 3, 7];
export const riverPoints = (n: number) => (n <= 6 ? [0, 0, 2, 5, 8, 11, 15][n] : 15 + 4 * (n - 6));
export const fieldPoints = (n: number) => (n < 2 ? 0 : 5);
export const buildingPoints = (n: number) => (n < 3 ? 0 : 5);

function groups(cells: Cell[], kind: Kind): number[][] {
  const member = cells.map((c) => landscape(c)?.kind === kind);
  const seen = new Set<number>();
  const out: number[][] = [];
  member.forEach((m, start) => {
    if (!m || seen.has(start)) return;
    const group = [start];
    seen.add(start);
    for (const i of group) for (const n of NEIGHBORS[i]) {
      if (member[n] && !seen.has(n)) { seen.add(n); group.push(n); }
    }
    out.push(group);
  });
  return out;
}

/** Länge des längsten Flusses: kürzester Weg zwischen den zwei entferntesten Wasserfeldern. */
export function longestRiver(cells: Cell[]): number {
  let best = 0;
  for (const group of groups(cells, 'water')) for (const start of group) {
    const dist = new Map([[start, 1]]);
    for (const [i, d] of dist) {
      best = Math.max(best, d);
      for (const n of NEIGHBORS[i]) if (group.includes(n) && !dist.has(n)) dist.set(n, d + 1);
    }
  }
  return best;
}

export type LandscapeScore = Record<Kind, number>;

/** Verschiedene Steinarten rings um ein Feld. Es zählt der oberste Stein, also auch ein kahler Stamm oder ein einzelner roter Stein. */
const surroundings = (cells: Cell[], i: number) => new Set(NEIGHBORS[i].map((n) => cells[n].stack.at(-1)).filter(Boolean)).size;
/** Bringt das Gebäude auf diesem Feld schon Punkte? */
export const buildingScores = (cells: Cell[], i: number) => landscape(cells[i])?.kind === 'building' && buildingPoints(surroundings(cells, i)) > 0;

export function scoreLandscape(cells: Cell[]): LandscapeScore {
  const land = cells.map(landscape);
  const score: LandscapeScore = { tree: 0, mountain: 0, water: riverPoints(longestRiver(cells)), field: 0, building: 0 };
  land.forEach((l, i) => {
    if (l?.kind === 'tree') score.tree += TREE_POINTS[l.height];
    if (l?.kind === 'mountain' && NEIGHBORS[i].some((n) => land[n]?.kind === 'mountain')) {
      score.mountain += MOUNTAIN_POINTS[l.height];
    }
    if (l?.kind === 'building') score.building += buildingPoints(surroundings(cells, i));
  });
  for (const g of groups(cells, 'field')) score.field += fieldPoints(g.length);
  return score;
}
