import { useState } from 'react';
import { animal } from '../engine/animals';
import { freeCells, score, type Player } from '../engine/game';
import type { Kind } from '../engine/landscape';
import { animalImage } from '../scene/cardArt';
import { KIND_NAME, KIND_STONE, StoneArt } from './icons';
import { Modal } from './Modal';
import { PeopleTabs } from './PeopleTabs';

/** Woraus sich die Punkte zusammensetzen, zu mehreren für jede Person. */
export function ScoreSheet({ players, names, looks, who, start, onClose }: { players: Player[]; names?: string[]; looks: string[]; who: number; start: number; onClose: () => void }) {
  const [at, setAt] = useState(start);
  const p = players[at], s = score(p), free = freeCells(p);
  return <Modal title={`${s.total} ${s.total === 1 ? 'Punkt' : 'Punkte'}`} onClose={onClose}>
    {names && <PeopleTabs names={names} looks={looks} who={who} at={at} onPick={setAt} />}
    <ul className="breakdown">{(Object.keys(s.land) as Kind[]).map((k) => <li key={k}><StoneArt stone={KIND_STONE[k]} /><span>{KIND_NAME[k]}</span><b>{s.land[k]}</b></li>)}
      {p.cards.map((c) => <li key={c.id}><img className="stone" src={animalImage(c.id)} alt="" /><span>{animal(c.id).name} <small>{c.placed} von {animal(c.id).points.length}</small></span><b>{c.placed ? animal(c.id).points[c.placed - 1] : 0}</b></li>)}</ul>
    <p>Noch {free} {free === 1 ? 'Feld' : 'Felder'} frei. Die Partie endet, wenn es höchstens zwei sind.</p></Modal>;
}
