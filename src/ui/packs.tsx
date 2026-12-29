import '../packs.css';
import { useState } from 'react';
import { PACKS } from '../engine/animals';
import type { Stone } from '../engine/landscape';
import { animalImage } from '../scene/cardArt';
import { STONE_NAME, StoneArt } from './icons';

const KEY = 'inselidyll.pakete.v1';
/** Gewählte Zusatzpakete, gemerkt auf diesem Gerät. */
export function loadPacks(): string[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]).filter((id) => PACKS.some((p) => p.id === id)); } catch { return []; }
}

/** Zusatzpakete für die nächste Partie an- und abwählen. */
export function PackPicker({ onChange }: { onChange?: (packs: string[]) => void }) {
  const [on, setOn] = useState(loadPacks);
  const toggle = (id: string) => {
    const next = on.includes(id) ? on.filter((p) => p !== id) : [...on, id];
    setOn(next); onChange?.(next);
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
  })}</>;
}
