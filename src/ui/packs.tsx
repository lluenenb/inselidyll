import '../packs.css';
import { useState } from 'react';
import { PACKS } from '../engine/animals';
import { LANDS, type Land, type Stone } from '../engine/landscape';
import { animalImage, landscapeImage } from '../scene/cardArt';
import { hasWebGL } from '../scene/webgl';
import { STONE_NAME, StoneArt } from './icons';

const KEY = 'inselidyll.pakete.v1', ONLY = 'inselidyll.nurneue.v1', LAND = 'inselidyll.landschaft.v1';
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* gilt dann bis zum Neuladen */ } };
const kept = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
/** Nur mit Tieren aus den Paketen spielen; geht ab zwei Paketen. */
export const loadOnly = () => kept(ONLY) === 'ja' && loadPacks().length > 1;
export const loadLand = (): Land => LANDS.find((l) => l === kept(LAND)) ?? 'wiese';
/** Gewählte Zusatzpakete, gemerkt auf diesem Gerät. */
export function loadPacks(): string[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).filter((id) => PACKS.some((p) => p.id === id)); } catch { return []; }
}

/** Zusatzpakete für die nächste Partie an- und abwählen. */
export function PackPicker({ onChange }: { onChange?: (packs: string[], only: boolean) => void }) {
  const [on, setOn] = useState(loadPacks);
  const [only, setOnly] = useState(() => kept(ONLY) === 'ja');
  const toggle = (id: string) => {
    const next = on.includes(id) ? on.filter((p) => p !== id) : [...on, id];
    setOn(next); onChange?.(next, only && next.length > 1);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* gilt dann bis zum Neuladen */ }
  };
  return <>{PACKS.map((p) => {
    const chosen = on.includes(p.id), stones = Object.entries(p.stones) as [Stone, number][], total = stones.reduce((n, [, c]) => n + c, 0);
    return <div key={p.id} className={`pack-box${chosen ? ' on' : ''}`}>
      <button type="button" role="switch" aria-checked={chosen} className={`pack${chosen ? ' on' : ''}`} onClick={() => toggle(p.id)}>
        <img src={animalImage(p.animals[0].id)} alt="" /><span><b>{p.name}</b>+{p.animals.length} Tiere, +{total} Steine</span><i aria-hidden="true" /></button>
      {chosen && <div className="pack-more">
        <h3>+{total} Steine</h3>
        <ul className="pack-stones">{stones.map(([s, n]) => <li key={s}><StoneArt stone={s} /><b>+{n}</b><span>{STONE_NAME[s]}</span></li>)}</ul>
        <h3>+{p.animals.length} Tiere</h3>
        <ul className="pack-animals">{p.animals.map((a) => <li key={a.id}><img src={animalImage(a.id)} alt="" />{a.name}</li>)}</ul>
      </div>}
    </div>;
  })}
    {on.length > 1 && <button type="button" role="switch" aria-checked={only} className={`pack only${only ? ' on' : ''}`} onClick={() => { setOnly(!only); keep(ONLY, only ? 'nein' : 'ja'); onChange?.(on, !only); }}>
      <span><b>Nur neue Tiere</b>{only ? 'Ohne die 32 Originale. Reichen die neuen nicht für alle, kommen ein paar bekannte dazu.' : 'Die 32 Originale sind mit dabei.'}</span><i aria-hidden="true" /></button>}
  </>;
}

const LAND_NAME: Record<Land, string> = { wiese: 'Wiese', winter: 'Winter', strand: 'Strand', magie: 'Magische Welt' };
/** Landschaft der nächsten Partie; gilt für alle am Tisch. */
export function LandPicker({ onChange }: { onChange?: (land: Land) => void }) {
  const [at, setAt] = useState(loadLand);
  return <section className="time lands" aria-labelledby="land-title"><h2 id="land-title">Landschaft</h2>
    <div role="radiogroup" aria-labelledby="land-title">{LANDS.map((l) => <button type="button" key={l} role="radio" aria-checked={at === l} className={`${l}${at === l ? ' selected' : ''}`} onClick={() => { setAt(l); keep(LAND, l); onChange?.(l); }}>
      {hasWebGL && <img src={landscapeImage(l)} alt="" />}<b>{LAND_NAME[l]}</b></button>)}</div></section>;
}
