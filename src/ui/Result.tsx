import { useState } from 'react';
import type { Score } from '../engine/game';
import type { Kind } from '../engine/landscape';
import { animalImage } from '../scene/cardArt';
import { CameraIcon, KIND_COLOR, KIND_NAME } from './icons';
import { playedText } from './PlayedTime';
import { Modal } from './Modal';

export const RANKS: [number, string, string][] = [
  [130, 'Inselidyll', 'Eine Insel wie verzaubert.'],
  [110, 'Urwald', 'Hier will jedes Tier wohnen.'],
  [85, 'Lichter Hain', 'Ein richtig schöner Lebensraum.'],
  [60, 'Junger Wald', 'Da wächst etwas heran.'],
  [0, 'Setzling', 'Ein guter Anfang.'],
];

interface Props {
  /** Platz jeder Person, bei Gleichstand nach Zahl der Tiere. */
  places: number[];
  scores: Score[]; me: number; names?: string[]; looks: string[]; best: number; isRecord: boolean;
  /** Verbrauchte Spielzeit je Person, wenn mitgezählt. */
  played?: number[];
  /** Fehlt online für alle, die den Raum nicht eröffnet haben. */
  host?: string;
  onAgain?: () => void; onPhoto?: () => void; onLook: () => void; onFinale: () => void; onMenu: () => void;
}

export function Result({ places, scores, me, names, looks, best, isRecord, played, host, onAgain, onPhoto, onLook, onFinale, onMenu }: Props) {
  const score = scores[me];
  // Zu mehreren zeigt ein Tipp auf eine Person deren Verteilung, am Anfang steht die eigene.
  const [at, setAt] = useState(me);
  const shown = scores[at];
  const rank = RANKS.findIndex(([min]) => score.total >= min), next = RANKS[rank - 1];
  const rows = [...(Object.keys(score.land) as Kind[]).map((k) => ({ name: KIND_NAME[k], n: shown.land[k], color: KIND_COLOR[k] })),
    { name: 'Tiere', n: shown.animals, color: '#f08a35' }];
  const max = Math.max(1, ...scores.flatMap((s) => [...Object.values(s.land), s.animals]));
  const winners = names?.filter((_, i) => places[i] === 1) ?? [];
  // Nur erwähnen, wenn die Tiere den Sieg entschieden haben.
  const byAnimals = winners.length === 1 && scores.filter((s) => s.total === scores[places.indexOf(1)].total).length > 1;
  const order = scores.map((s, i) => ({ i, n: s.total })).sort((a, b) => places[a.i] - places[b.i]);
  const title = !names ? RANKS[rank][1] : places[me] === 1 ? (winners.length > 1 ? 'Geteilter Sieg!' : 'Du hast gewonnen!') : `${winners.join(' und ')} ${winners.length > 1 ? 'gewinnen' : 'gewinnt'}!`;
  return (
    <Modal title={title} onClose={onLook}>
      <div className="result">
        {names ? <><ol className="ranking">{order.map(({ i, n }) => <li key={i} className={`${i === me ? 'me' : ''}${i === at ? ' at' : ''}`}><button type="button" aria-pressed={i === at} aria-label={`${i === me ? 'Deine Punkte' : `Punkte von ${names[i]}`}: ${n}, Verteilung zeigen`} onClick={() => setAt(i)}>
          <b>{places[i]}.</b><img src={animalImage(looks[i])} alt="" /><span>{names[i]}</span>{played && <time aria-label={`Spielzeit ${playedText(played[i])}`}>{playedText(played[i])}</time>}<strong>{n}</strong></button></li>)}</ol>{byAnimals && <p>Gleich viele Punkte: Mehr angesiedelte Tiere entscheiden.</p>}</>
        : <><p className="result-total"><strong>{score.total}</strong> Punkte</p><p>{RANKS[rank][2]} {next && `Noch ${next[0] - score.total} bis „${next[1]}“.`}</p></>}
        <p className="result-best">{isRecord ? 'Dein neuer Rekord!' : `Dein Rekord: ${best}`}</p>
        {names && <h3>{at === me ? 'Deine Punkte' : `Punkte von ${names[at]}`}</h3>}
        <ul>{rows.map((r) => <li key={r.name}><span>{r.name}</span><i><em style={{ width: `${(r.n / max) * 100}%`, background: r.color }} /></i><b>{r.n}</b></li>)}</ul>
        <div className="actions">{onAgain ? <button type="button" className="primary" onClick={onAgain}>Neue Partie</button> : <p>{host} kann eine neue Partie starten.</p>}
          {onPhoto && <button type="button" className="with-icon" onClick={onPhoto}><CameraIcon />Bild der Insel speichern</button>}
          <button type="button" onClick={onFinale}>Rundflug nochmal ansehen</button><button type="button" onClick={onLook}>Insel ansehen</button><button type="button" onClick={onMenu}>Hauptmenü</button></div>
      </div>
    </Modal>
  );
}
