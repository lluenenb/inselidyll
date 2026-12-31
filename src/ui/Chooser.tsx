import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animal } from '../engine/animals';
import type { HeldCard } from '../engine/game';
import type { Stone } from '../engine/landscape';
import { bigCardImage } from '../scene/cardArt';
import { Habitat } from './Card';
import { STONE_NAME, StoneArt } from './icons';

type Tab = 'stones' | 'animals' | 'mine';
interface Props {
  displays: Stone[][];
  market: string[];
  mine: HeldCard[];
  /** Darf ich gerade nehmen? Sonst ist alles nur zum Ansehen. */
  active: boolean;
  busy: boolean;
  display: number | null;
  card: string | null;
  canTakeAnimal: (id: string) => boolean;
  /** Kann ich überhaupt noch ein Tier nehmen? */
  room: boolean;
  onDisplay: (i: number) => void;
  onCard: (id: string) => void;
  onEnlarge: (id: string) => void;
  onTake: () => void;
}

/** Breite Tierkarten zum Wischen: großes Bild, Name, Lebensraum und Punkte stehen direkt darauf. */
function Cards({ ids, label, children }: { ids: string[]; label: string; children: (id: string) => ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const go = (i: number) => row.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  const onScroll = () => {
    const r = row.current!, middle = r.getBoundingClientRect().left + r.getBoundingClientRect().width / 2;
    const far = [...r.children].map((c) => { const b = c.getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - middle); });
    setAt(far.indexOf(Math.min(...far)));
  };
  return <>
    <div className="wide-cards" ref={row} aria-label={label} onScroll={onScroll}>{ids.map(children)}</div>
    {ids.length > 1 && <div className="dots">{ids.map((id, i) => <button type="button" key={id} aria-label={`${animal(id).name} zeigen`} className={i === at ? 'on' : ''} onClick={() => go(i)} />)}</div>}
  </>;
}

const face = (id: string, placed?: number) => { const a = animal(id); return <>
  <img src={bigCardImage(id)} alt="" width="900" height="640" draggable={false} />
  <span className="face"><span className="face-top"><b>{a.name}</b><span className="card-points">{a.points.map((p, i) => <i key={p} className={i < (placed ?? 0) ? 'on' : ''}>{p}</i>)}</span></span>
    <span className="face-text"><Habitat text={a.habitat} /></span></span></>; };

/** Nur die Tiere, wenn man beim Bauen nachträglich eines nimmt. */
export function AnimalChooser({ ids, card, canTakeAnimal, onCard }: { ids: string[]; card: string | null; canTakeAnimal: (id: string) => boolean; onCard: (id: string) => void }) {
  return <Cards ids={ids} label="Tierkarten zur Auswahl">{(id) => <button type="button" key={id} data-card={id} aria-pressed={card === id}
    className={`wide-card${card === id ? ' selected' : ''}${canTakeAnimal(id) ? '' : ' dim'}`} onClick={() => onCard(id)}>{face(id)}{card === id && <em aria-hidden="true">✓</em>}</button>}</Cards>;
}

/** Auswahl für große Schrift: Steine und Tiere in Reitern statt übereinander, ohne eigenes Hinweisfenster. */
export function Chooser({ displays, market, mine, active, busy, display, card, canTakeAnimal, room, onDisplay, onCard, onEnlarge, onTake }: Props) {
  const [tab, setTab] = useState<Tab>('stones');
  useEffect(() => { if (active) setTab('stones'); }, [active]);
  const shown = tab === 'mine' && !mine.length ? 'stones' : tab;
  const tabs: [Tab, string][] = [['stones', 'Steine'], ['animals', 'Tiere'], ...(mine.length ? [['mine', 'Meine'] as [Tab, string]] : [])];
  const done = { stones: display !== null, animals: card !== null, mine: false };
  return <>
    <div className="tabs" role="tablist">{tabs.map(([id, name]) => <button type="button" key={id} role="tab" aria-selected={shown === id} className={shown === id ? 'on' : ''} onClick={() => setTab(id)}>
      {name}{active && done[id] && <span aria-label="gewählt"> ✓</span>}</button>)}</div>
    {shown === 'stones' && <div className={`displays big${active ? '' : ' idle'}`}>{displays.map((d, i) => <button type="button" key={i} disabled={!d.length || !active || busy} aria-pressed={display === i} aria-label={d.map((s) => STONE_NAME[s]).join(', ')}
      className={`display${display === i ? ' selected' : ''}`} onClick={() => onDisplay(i)}>{d.map((s, j) => <StoneArt key={j} stone={s} />)}</button>)}</div>}
    {shown === 'animals' && (market.length ? <Cards ids={market} label="Tierkarten zur Auswahl">{(id) => <button type="button" key={id} data-card={id} aria-pressed={card === id}
      className={`wide-card${card === id ? ' selected' : ''}${active && !canTakeAnimal(id) ? ' dim' : ''}`} onClick={() => onCard(id)}>{face(id)}{card === id && <em aria-hidden="true">✓</em>}</button>}</Cards> : <p className="wait">Alle Tiere sind vergeben.</p>)}
    {shown === 'mine' && <Cards ids={mine.map((c) => c.id)} label="Deine Tiere">{(id) => <button type="button" key={id} className="wide-card" onClick={() => onEnlarge(id)}>{face(id, mine.find((c) => c.id === id)!.placed)}</button>}</Cards>}
    {active && (display === null
      ? <button type="button" className="primary wide" disabled={shown === 'stones'} onClick={() => setTab('stones')}>{shown === 'stones' ? 'Wähle drei Steine' : 'Jetzt Steine wählen'}</button>
      : card === null && shown === 'stones' && room && market.length
        ? <button type="button" className="primary wide" onClick={() => setTab('animals')}>Weiter zu den Tieren</button>
        : <button type="button" className="primary wide" disabled={busy} onClick={onTake}>{card ? `Mit ${animal(card).name} nehmen` : 'Nur die Steine nehmen'}</button>)}
  </>;
}
