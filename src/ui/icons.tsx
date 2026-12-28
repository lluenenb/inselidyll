import type { Kind, Stone } from '../engine/landscape';
import { stoneImage } from '../scene/cardArt';

export const STONE_NAME: Record<Stone, string> = { wood: 'Stamm', leaf: 'Krone', rock: 'Berg', water: 'Wasser', field: 'Blumen', house: 'Gebäude' };
export const KIND_NAME: Record<Kind, string> = { tree: 'Bäume', mountain: 'Berge', water: 'Wasser', field: 'Blumen', building: 'Gebäude' };
export const KIND_STONE: Record<Kind, Stone> = { tree: 'leaf', mountain: 'rock', water: 'water', field: 'field', building: 'house' };
export const KIND_COLOR: Record<Kind, string> = { tree: '#7dbd5e', mountain: '#a7abb9', water: '#79c0e4', field: '#f3c623', building: '#de7062' };

export const StoneArt = ({ stone }: { stone: Stone }) => <img className="stone" src={stoneImage(stone)} alt={STONE_NAME[stone]} draggable={false} />;

const icon = (d: string) => () => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
export const MenuIcon = icon('M5 7h14M5 12h14M5 17h14');
export const UndoIcon = icon('M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3');
export const CheckIcon = icon('M5 12.5l4.500 4.500L19 7.500');
export const BackIcon = icon('M14 6l-6 6 6 6');
