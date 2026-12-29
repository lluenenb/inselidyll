import { useState } from 'react';
import { PACKS } from '../engine/animals';
import { animalImage } from '../scene/cardArt';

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
  return <>{PACKS.map((p) => <button type="button" key={p.id} role="switch" aria-checked={on.includes(p.id)} className={`pack${on.includes(p.id) ? ' on' : ''}`} onClick={() => toggle(p.id)}>
    <img src={animalImage(p.animals[0].id)} alt="" /><span><b>{p.name}</b>{p.animals.length} Tiere zusätzlich</span><i aria-hidden="true" /></button>)}</>;
}
