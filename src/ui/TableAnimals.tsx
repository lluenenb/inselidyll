import { useContext, useState } from 'react';
import { animal } from '../engine/animals';
import { isComplete, type HeldCard, type Player } from '../engine/game';
import { animalImage, cardImage } from '../scene/cardArt';
import { EnlargeCard } from './Card';
import { Modal } from './Modal';

const points = (c: HeldCard) => (c.placed ? animal(c.id).points[c.placed - 1] : 0);

/** Tierkarten aller am Tisch: oben die Person wählen, darunter offene und fertige Tiere. */
export function TableAnimals({ players, names, looks, who, start, onClose }: { players: Player[]; names: string[]; looks: string[]; who: number; start: number; onClose: () => void }) {
  const [at, setAt] = useState(start);
  const enlarge = useContext(EnlargeCard);
  const { cards } = players[at], open = cards.filter((c) => !isComplete(c)), done = cards.filter(isComplete);
  const total = cards.reduce((s, c) => s + points(c), 0);
  const list = (group: HeldCard[]) => <ul className="table-cards">{group.map((c) => {
    const a = animal(c.id);
    return <li key={c.id}><button type="button" aria-label={`${a.name}, ${c.placed} von ${a.points.length} eingezogen, groß ansehen`} onClick={() => enlarge(c.id)}>
      <img src={cardImage(c.id)} alt="" width="480" height="320" /><b>{a.name}</b>
      <span className="card-points">{a.points.map((p, i) => <i key={p} className={i < c.placed ? 'on' : ''}>{p}</i>)}</span></button></li>;
  })}</ul>;
  return <Modal title="Tiere am Tisch" onClose={onClose}>
    <div className="people-tabs" role="tablist">{names.map((n, i) => <button type="button" key={i} role="tab" aria-selected={i === at} className={i === at ? 'selected' : ''} onClick={() => setAt(i)}>
      <img src={animalImage(looks[i])} alt="" /><span>{i === who ? 'Du' : n}</span></button>)}</div>
    {!cards.length ? <p className="table-none">{at === who ? 'Du hast' : `${names[at]} hat`} noch keine Tierkarte genommen.</p> : <>
      <p className="table-sum"><b>{total}</b> {total === 1 ? 'Punkt' : 'Punkte'} mit {at === who ? 'deinen Tieren' : `den Tieren von ${names[at]}`}</p>
      {open.length > 0 && <><h3>Noch offen</h3>{list(open)}</>}
      {done.length > 0 && <><h3>Fertig</h3>{list(done)}</>}</>}
  </Modal>;
}
