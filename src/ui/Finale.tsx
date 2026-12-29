import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from 'react';
import { animal } from '../engine/animals';
import { score, type Player } from '../engine/game';
import type { BoardScene } from '../scene/BoardScene';
import { animalImage, heroImage } from '../scene/cardArt';
import { RANKS } from './Result';
import { playFanfare, playSettle } from './sound';

interface Props {
  players: Player[]; names?: string[]; looks: string[]; me: number;
  sceneRef: RefObject<BoardScene | null>;
  onIsland: (who: number) => void; onDone: () => void;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Allein steht das Tier auf dem Treppchen, das am häufigsten eingezogen ist. */
const favourite = (p: Player) => [...p.cards].sort((a, b) => b.placed - a.placed).find((c) => c.placed)?.id ?? 'frog';
const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: `${(i * 37) % 100}%`, background: ['#ffd23f', '#ff8fa3', '#7fc4ea', '#8ccf6a', '#ffa64d', '#fff'][i % 6],
  animationDelay: `${(i * 0.23) % 3.2}s`, animationDuration: `${3 + ((i * 7) % 10) / 5}s`, width: 7 + (i % 3) * 3,
}));

/** Rundflug über alle Inseln, vom letzten zum ersten Platz, und danach die Siegerehrung. */
export function Finale({ players, names, looks, me, sceneRef, onIsland, onDone }: Props) {
  const ranked = useMemo(() => {
    const all = players.map((p, who) => ({ who, total: score(p).total, look: looks[who] ?? favourite(p) })).sort((a, b) => b.total - a.total || a.who - b.who);
    return all.map((r) => ({ ...r, place: all.filter((o) => o.total > r.total).length + 1 }));
  }, [players, looks]);
  const route = useMemo(() => [...ranked].reverse(), [ranked]);
  const [stop, setStop] = useState(0);
  const podium = stop >= route.length;
  const here = route[Math.min(stop, route.length - 1)];

  useEffect(() => onIsland(here.who), [here.who]);
  useEffect(() => {
    if (podium) { const t = setTimeout(playFanfare, ranked.length > 1 ? 1500 : 500); return () => clearTimeout(t); }
    playSettle();
    let cancel = () => {};
    const next = () => setStop((s) => s + 1);
    // Kurz die ganze Insel zeigen, dann losfliegen.
    const t = setTimeout(() => {
      if (sceneRef.current) cancel = sceneRef.current.tour(route.length > 3 ? 3 : 4, next);
      else { const w = setTimeout(next, 3000); cancel = () => clearTimeout(w); }
    }, 700);
    return () => { clearTimeout(t); cancel(); };
  }, [stop]);

  if (!podium) {
    const p = players[here.who], kinds = p.cards.filter((c) => c.placed), count = kinds.reduce((n, c) => n + c.placed, 0);
    return (
      <div className="finale">
        {(!names || reducedMotion()) && <div className="veil" key={stop} />}
        <button type="button" className="skip" onClick={() => setStop(route.length)}>Zur Siegerehrung</button>
        <button type="button" className="caption" key={`c${stop}`} onClick={() => setStop(stop + 1)}>
          <img src={animalImage(here.look)} alt="" />
          <span><b>{!names || here.who === me ? 'Deine Insel' : `Insel von ${names[here.who]}`}</b>
            {here.total} Punkte, {count === 0 ? 'noch ohne Tiere' : count === 1 ? `1 Tier: ${animal(kinds[0].id).name}` : `${count} Tiere aus ${kinds.length} ${kinds.length === 1 ? 'Art' : 'Arten'}`}</span>
          <i aria-hidden="true">›</i><em className="sr">Weiter</em>
        </button>
      </div>
    );
  }
  const winners = ranked.filter((r) => r.place === 1), top = ranked.slice(0, 3);
  const title = !names ? RANKS.find(([min]) => ranked[0].total >= min)![1]
    : winners.length > 1 ? 'Geteilter Sieg!' : winners[0].who === me ? 'Du hast gewonnen!' : `${names[winners[0].who]} gewinnt!`;
  // Zweiter links, Erster in der Mitte, Dritter rechts.
  const steps = [top[1], top[0], top[2]].filter(Boolean);
  return (
    <div className="finale podium-on" role="dialog" aria-label="Siegerehrung">
      <div className="confetti" aria-hidden="true">{CONFETTI.map((c, i) => <i key={i} style={c} />)}</div>
      <p className="kicker">Siegerehrung</p>
      <h2>{title}</h2>
      <div className="podium">{steps.map((r) => <div key={r.who} className={`step p${r.place}`} style={{ '--wait': `${ranked.length === 1 ? 0.2 : (3 - top.indexOf(r)) * 0.45 - 0.3}s` } as CSSProperties}>
        <img src={heroImage(r.look)} alt="" /><div className="block"><strong>{r.place}</strong><b>{names ? names[r.who] : animal(r.look).name}</b><span>{r.total} Punkte</span></div></div>)}</div>
      {ranked.length > 3 && <ul className="others">{ranked.slice(3).map((r) => <li key={r.who}><b>{r.place}.</b><img src={animalImage(r.look)} alt="" />{names![r.who]}<span>{r.total}</span></li>)}</ul>}
      <button type="button" className="primary wide" onClick={onDone}>Auswertung zeigen</button>
    </div>
  );
}
