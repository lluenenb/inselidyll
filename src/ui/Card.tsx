import { createContext, useContext, useRef, type PointerEvent, type ReactNode } from 'react';
import { FIGURE_OF, type AnimalCard } from '../engine/animals';
import { bigCardImage, cardImage, habitatImage } from '../scene/cardArt';
import { Modal } from './Modal';

/** Öffnet eine Tierkarte in voller Größe. */
export const EnlargeCard = createContext<(id: string) => void>(() => {});
const HOLD_MS = 420;

const hasHouse = (card: AnimalCard) => card.pattern.some((p) => p.kind === 'building');
/** Erklärt den gestreiften Sockel, sobald eine Karte ein Haus zeigt. */
const HouseBase = () => <p className="house-base"><i aria-hidden="true" />Haus auf Holz, Stein oder Rot</p>;

/** Lebensraum in Worten, genaue Höhen fett. */
export const Habitat = ({ text }: { text: string }) => <>{text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}</>;

/** Aufgeklappte Tierkarte über der Ablage. */
export function CardPopup({ card, placed, note, onTap, onClose }: { card: AnimalCard; placed?: number; note?: ReactNode; onTap?: () => void; onClose: () => void }) {
  const enlarge = useContext(EnlargeCard);
  return (
    <div className="popup" role="status" onClick={(e) => { if (!(e.target as Element).closest('button')) onTap?.(); }}>
      <button type="button" className="enlarge" aria-label={`${card.name} groß ansehen`} onClick={() => enlarge(card.id)}><img src={cardImage(card.id)} alt="" width="480" height="320" /></button>
      <div>
        <h2>{card.name}</h2>
        <p><Habitat text={card.habitat} /></p>
        <p className="card-points" aria-label={`Punkte: ${card.points.join(', ')}`}>{card.points.map((p, i) => <i key={p} className={i < (placed ?? 0) ? 'on' : ''}>{p}</i>)}</p>
        {hasHouse(card) && <HouseBase />}
        {note && <p className="popup-note">{note}</p>}
      </div>
      <button type="button" className="close" aria-label="Karte schließen" onClick={onClose}>✕</button>
    </div>
  );
}

/** Tierkarte in voller Größe. */
export function BigCard({ card, placed, onClose }: { card: AnimalCard; placed?: number; onClose: () => void }) {
  return (
    <Modal title={card.name} onClose={onClose}>
      <div className="big-card">
        <img src={bigCardImage(card.id)} alt="" width="900" height="640" />
        <p><Habitat text={card.habitat} /></p>
        {hasHouse(card) && <HouseBase />}
        <p className="card-points" aria-label={`Punkte: ${card.points.join(', ')}`}>{card.points.map((p, i) => <i key={p} className={i < (placed ?? 0) ? 'on' : ''}>{p}</i>)}</p>
      </div>
    </Modal>
  );
}

interface AnimalProps { card: AnimalCard; placed?: number; selected?: boolean; ready?: boolean; hint?: boolean; dim?: boolean; onClick: () => void }
/** Trennstellen für lange Namen auf schmalen Bildschirmen. */
const HYPHENS: Record<string, string> = { santa: 'Weihnachts\u00admann', elf: 'Weihnachts\u00adelf', snowman: 'Schnee\u00admann', snowowl: 'Schnee\u00adeule', robin: 'Rot\u00adkehlchen', reindeer: 'Lichter-Rentier', mermaid: 'Meer\u00adjungfrau', golem: 'Stein\u00adgolem', spirit: 'Wald\u00adgeist', dog: 'Hof\u00adhund', hornbill: 'Nashorn\u00advogel', buffalo: 'Wasser\u00adbüffel', betta: 'Kampf\u00adfisch', siamcat: 'Siam\u00adkatze', monitor: 'Binden\u00adwaran', squirrel: 'Eichhörn\u00adchen', bat: 'Fleder\u00admaus', meerkat: 'Erd\u00admännchen', boar: 'Wild\u00adschwein', fennec: 'Wüsten\u00adfuchs', ladybird: 'Marien\u00adkäfer', snowmonkey: 'Schnee\u00adaffe', crocodile: 'Kroko\u00addil', hare: 'Kanin\u00adchen', icewolf: 'Polar\u00adwolf', raccoon: 'Wasch\u00adbär', marmot: 'Murmel\u00adtier', butterfly: 'Schmetter\u00adling', turtle: 'Schild\u00adkröte' };

/** Tier in seinem Lebensraum mit Namen; die genaue Karte öffnet sich beim Antippen. */
export function AnimalButton({ card, placed, selected, ready, hint, dim, onClick }: AnimalProps) {
  const enlarge = useContext(EnlargeCard);
  const press = useRef({ timer: 0, x: 0, y: 0, held: false });
  const cancel = () => clearTimeout(press.current.timer);
  const hold = {
    onPointerDown: (e: PointerEvent) => {
      cancel();
      press.current = { x: e.clientX, y: e.clientY, held: false, timer: window.setTimeout(() => { press.current.held = true; enlarge(card.id); }, HOLD_MS) };
    },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 9) cancel(); },
    onPointerUp: cancel, onPointerCancel: cancel, onPointerLeave: cancel,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    // Nach langem Drücken soll das Loslassen die Karte nicht zusätzlich auswählen.
    onClick: () => { if (press.current.held) press.current.held = false; else onClick(); },
  };
  return (
    <button type="button" className={`animal${selected ? ' selected' : ''}${ready ? ' ready' : ''}${hint ? ' hint' : ''}${dim ? ' dim' : ''}`} data-card={card.id}
      aria-pressed={!!selected} aria-label={`${card.name}${placed === undefined ? '' : `, ${placed} von ${card.points.length} angesiedelt`}${ready ? ', kann einziehen' : ''}`} {...hold}>
      <img src={habitatImage(card.id)} alt="" width="210" height="280" draggable={false} />
      <span>{HYPHENS[FIGURE_OF[card.id] ?? card.id] ?? card.name}</span>
      {placed !== undefined && <i>{placed}/{card.points.length}</i>}
    </button>
  );
}
