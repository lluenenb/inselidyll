import { animalImage } from '../scene/cardArt';

/** Umschalter zwischen den Personen am Tisch. */
export const PeopleTabs = ({ names, looks, who, at, onPick }: { names: string[]; looks: string[]; who: number; at: number; onPick: (i: number) => void }) =>
  <div className="people-tabs" role="tablist">{names.map((n, i) => <button type="button" key={i} role="tab" aria-selected={i === at} className={`${i === at ? 'selected' : ''}${i === who ? ' own' : ''}`} onClick={() => onPick(i)}>
    <img src={animalImage(looks[i])} alt="" /><span>{i === who ? 'Du' : n}</span></button>)}</div>;
