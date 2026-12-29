import type { Cell, Stone } from '../engine/landscape';
import { STONE_NAME } from './icons';

const FITS: Record<Stone, string> = {
  water: 'Wasser gehört auf ein leeres Feld.',
  field: 'Blumen gehören auf ein leeres Feld.',
  wood: 'Ein Stamm passt nur auf ein leeres Feld oder auf einen einzelnen Stamm.',
  leaf: 'Eine Krone passt nur auf ein leeres Feld oder auf ein bis zwei Stämme.',
  rock: 'Ein Berg passt nur auf ein leeres Feld oder auf Berge, höchstens drei hoch.',
  house: 'Ein Gebäude passt nur auf ein leeres Feld oder auf genau einen Stamm, Berg oder roten Stein.',
};
/** Erklärt, warum ein Stein auf einem Feld nicht erlaubt ist. */
export function whyNot(cell: Cell, stone: Stone): string {
  if (cell.animal) return 'Hier wohnt schon ein Tier. Das Feld ist gesperrt.';
  const top = cell.stack.at(-1);
  if (top === 'water' || top === 'field' || top === 'leaf') return `Auf ${top === 'leaf' ? 'eine Krone' : STONE_NAME[top]} lässt sich nichts mehr bauen.`;
  return FITS[stone];
}
