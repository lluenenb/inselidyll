import type { ReactNode } from 'react';
import { MOUNTAIN_POINTS, riverPoints, TREE_POINTS, type Kind } from '../engine/landscape';
import { animalImage, landImage } from '../scene/cardArt';
import { Modal } from './Modal';

const Tile = ({ kind, name, note, wide, children }: { kind: Kind; name: string; note: string; wide?: boolean; children: ReactNode }) => (
  <section className={`pt pt-${kind}${wide ? ' full' : ''}`}><h4>{name}</h4><img src={landImage(kind)} alt="" />{children}<p>{note}</p></section>
);
const Heights = ({ points }: { points: number[] }) => <div className="heights">{[1, 2, 3].map((h) => <b key={h} aria-label={`Höhe ${h}: ${points[h]} Punkte`}>{points[h]}</b>)}</div>;

/** Punkte der Landschaften auf einen Blick. */
export const PointsGrid = () => (
  <div className="pts">
    <Tile kind="tree" name="Bäume" note="Je höher, desto mehr."><Heights points={TREE_POINTS} /></Tile>
    <Tile kind="mountain" name="Berge" note="Nur neben einem anderen Berg."><Heights points={MOUNTAIN_POINTS} /></Tile>
    <Tile kind="water" name="Fluss" wide note="Nur der längste zählt, auf dem kürzesten Weg von Ende zu Ende.">
      <table><tbody><tr><th scope="row">Felder</th>{[2, 3, 4, 5, 6].map((n) => <td key={n}>{n}</td>)}<td>je +1</td></tr>
        <tr><th scope="row">Punkte</th>{[2, 3, 4, 5, 6].map((n) => <td key={n}><b>{riverPoints(n)}</b></td>)}<td><b>+4</b></td></tr></tbody></table></Tile>
    <Tile kind="field" name="Blumen" note="Je Gruppe ab 2 Feldern, egal wie groß."><div className="heights"><b>5</b></div></Tile>
    <Tile kind="building" name="Gebäude" note="Ab 3 verschiedenen Steinarten ringsum. Dann raucht der Schornstein."><div className="heights"><b>5</b></div></Tile>
    <section className="pt full life"><img src={animalImage('squirrel')} alt="" /><div><h4>Tiere</h4><p>Mit jedem Einzug zählt die nächsthöhere Zahl auf der Karte.</p></div></section>
  </div>
);

export const Points = ({ onClose }: { onClose: () => void }) => <Modal title="So gibt es Punkte" onClose={onClose}><PointsGrid /></Modal>;
