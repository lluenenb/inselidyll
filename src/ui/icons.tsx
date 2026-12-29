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
export const StarIcon = () => <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="m12 2.500 2.900 6 6.600.900-4.800 4.600 1.200 6.500-5.900-3.200-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.900Z" strokeLinejoin="round" /></svg>;
export const PawIcon = () => <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><ellipse cx="5" cy="11" rx="2.1" ry="2.8" transform="rotate(-22 5 11)" /><ellipse cx="9.3" cy="6.3" rx="2.2" ry="3" /><ellipse cx="14.700" cy="6.3" rx="2.2" ry="3" /><ellipse cx="19" cy="11" rx="2.1" ry="2.8" transform="rotate(22 19 11)" /><path d="M12 11.500c-3.400 0-6 3.300-6 5.800 0 1.900 1.400 2.900 3 2.900 1.200 0 1.900-.5 3-.5s1.800.5 3 .5c1.600 0 3-1 3-2.900 0-2.500-2.600-5.800-6-5.800Z" /></svg>;
export const FoldIcon = () => <svg viewBox="0 0 24 12" width="24" height="12" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 3 7 6 7-6" /></svg>;
export const InfoIcon = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 11v7" /><path d="M12 5.8v.1" strokeWidth="3.8" /></svg>;
