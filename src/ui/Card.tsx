import type { ReactNode } from 'react';
import type { AnimalCard } from '../engine/animals';
import { cardImage, habitatImage } from '../scene/cardArt';

/** Lebensraum in Worten, genaue Höhen fett. */
export const Habitat = ({ text }: { text: string }) => <>{text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}</>;

/** Aufgeklappte Tierkarte über der Ablage. */
export function CardPopup({ card, placed, note, onClose }: { card: AnimalCard; placed?: number; note?: ReactNode; onClose: () => void }) {
  return (
    <div className="popup" role="status">
      <img src={cardImage(card.id)} alt="" width="480" height="320" />
      <div>
        <h2>{card.name}</h2>
        <p><Habitat text={card.habitat} /></p>
        <p className="card-points" aria-label={`Punkte: ${card.points.join(', ')}`}>{card.points.map((p, i) => <i key={p} className={i < (placed ?? 0) ? 'on' : ''}>{p}</i>)}</p>
        {note && <p className="popup-note">{note}</p>}
      </div>
      <button type="button" className="close" aria-label="Karte schließen" onClick={onClose}>✕</button>
    </div>
  );
}

interface AnimalProps { card: AnimalCard; placed?: number; selected?: boolean; ready?: boolean; hint?: boolean; dim?: boolean; onClick: () => void }
/** Trennstellen für lange Namen auf schmalen Bildschirmen. */
const HYPHENS: Record<string, string> = { squirrel: 'Eichhörn\u00adchen', bat: 'Fleder\u00admaus', meerkat: 'Erd\u00admännchen', boar: 'Wild\u00adschwein', fennec: 'Wüsten\u00adfuchs', ladybird: 'Marien\u00adkäfer', snowmonkey: 'Schnee\u00adaffe', crocodile: 'Kroko\u00addil', hare: 'Kanin\u00adchen', icewolf: 'Polar\u00adwolf', raccoon: 'Wasch\u00adbär', marmot: 'Murmel\u00adtier', butterfly: 'Schmetter\u00adling', turtle: 'Schild\u00adkröte' };

/** Tier in seinem Lebensraum mit Namen; die genaue Karte öffnet sich beim Antippen. */
export function AnimalButton({ card, placed, selected, ready, hint, dim, onClick }: AnimalProps) {
  return (
    <button type="button" className={`animal${selected ? ' selected' : ''}${ready ? ' ready' : ''}${hint ? ' hint' : ''}${dim ? ' dim' : ''}`} data-card={card.id}
      aria-pressed={!!selected} aria-label={`${card.name}${placed === undefined ? '' : `, ${placed} von ${card.points.length} angesiedelt`}${ready ? ', kann einziehen' : ''}`} onClick={onClick}>
      <img src={habitatImage(card.id)} alt="" width="210" height="280" draggable={false} />
      <span>{HYPHENS[card.id] ?? card.name}</span>
      {placed !== undefined && <i>{placed}/{card.points.length}</i>}
    </button>
  );
}
