import type { Kind, Stone } from '../engine/landscape';
import { hasWebGL } from '../scene/webgl';
import { stoneImage } from '../scene/cardArt';

export const STONE_NAME: Record<Stone, string> = { wood: 'Stamm', leaf: 'Krone', rock: 'Berg', water: 'Wasser', field: 'Blumen', house: 'Gebäude' };
export const KIND_NAME: Record<Kind, string> = { tree: 'Bäume', mountain: 'Berge', water: 'Wasser', field: 'Blumen', building: 'Gebäude' };
export const KIND_STONE: Record<Kind, Stone> = { tree: 'leaf', mountain: 'rock', water: 'water', field: 'field', building: 'house' };
export const KIND_COLOR: Record<Kind, string> = { tree: '#7dbd5e', mountain: '#a7abb9', water: '#79c0e4', field: '#f3c623', building: '#de7062' };

export const STONE_COLOR: Record<Stone, string> = { wood: '#8a6244', leaf: '#6fa05c', rock: '#9a9ca0', water: '#5fa9c8', field: '#e9c443', house: '#c9684f' };
export const StoneArt = ({ stone }: { stone: Stone }) => !hasWebGL ? <span className="stone plain" role="img" aria-label={STONE_NAME[stone]} style={{ background: STONE_COLOR[stone] }} /> : <img className="stone" src={stoneImage(stone)} alt={STONE_NAME[stone]} draggable={false} />;

const icon = (d: string) => () => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
export const MenuIcon = icon('M5 7h14M5 12h14M5 17h14');
export const UndoIcon = icon('M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3');
export const CheckIcon = icon('M5 12.5l4.500 4.500L19 7.500');
export const BackIcon = icon('M14 6l-6 6 6 6');
export const GearIcon = () => <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></svg>;
export const FoldIcon = () => <svg viewBox="0 0 24 12" width="24" height="12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 3 7 6 7-6" /></svg>;
export const InfoIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 11v7" /><path d="M12 5.8v.1" strokeWidth="3.8" /></svg>;
