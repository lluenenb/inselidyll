import '../clock.css';
import { useEffect, useRef, useState } from 'react';
import { serverNow } from '../online/client';
import { OTHERS_WAIT_MS, type Clock } from '../online/clock';
import { playTick } from './sound';

const HURRY = 10;
/** Restzeit in Sekunden; in der Pause steht sie still. */
const left = (c: Clock, who: number) => (c.ends[who] == null ? null : Math.min(c.seconds, (c.ends[who]! - (c.paused?.at ?? serverNow())) / 1000));
const clockText = (s: number) => { const n = Math.max(0, Math.ceil(s)); return n < 100 ? String(n) : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

function useTicks(ms: number) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}
const arc = (share: number, hurry: boolean) => ({ background: `conic-gradient(${hurry ? 'var(--orange)' : 'var(--green)'} ${Math.max(0, share) * 360}deg, #d8cfb8 0)` });

/** Rahmen um das Tier einer Person, der mit ihrer Zeit abläuft. */
export function Ring({ clock, who }: { clock: Clock; who: number }) {
  useTicks(250);
  const s = left(clock, who);
  return s === null ? null : <i className="ring" aria-hidden="true" style={arc(s / clock.seconds, s <= HURRY)} />;
}

interface Props { clock: Clock; who: number; active: number; names: string[]; onExpire: (mine: boolean) => void; onPause: () => void }
/** Große Uhr: die eigene Zeit, sonst die der Person, auf die gewartet wird. Antippen hält die Partie an. */
export function ClockButton({ clock, who, active, names, onExpire, onPause }: Props) {
  useTicks(200);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  const now = useRef(clock);
  now.current = clock;
  const last = useRef({ asked: 0, second: 99 });
  useEffect(() => {
    const t = setInterval(() => {
      const c = now.current, own = left(c, who), l = last.current;
      if (c.paused) return;
      if (own !== null) {
        const second = Math.ceil(own);
        if (second !== l.second && second <= HURRY && second > 0) playTick();
        l.second = second;
      }
      if (Date.now() - l.asked < 2500) return;
      const mine = own !== null && own <= 0;
      // Fällt ein Handy aus, melden sich die anderen, leicht versetzt.
      const others = c.ends.some((e, i) => i !== who && e !== null && serverNow() > e + OTHERS_WAIT_MS + who * 400);
      if (mine || others) { l.asked = Date.now(); expire.current(mine); }
    }, 200);
    return () => clearInterval(t);
  }, [who]);
  const shown = clock.ends[who] != null ? who : active;
  const s = shown < 0 ? null : left(clock, shown);
  if (s === null) return null;
  const hurry = s <= HURRY;
  return <button type="button" className={`turn-clock${hurry ? ' hurry' : ''}${shown === who ? ' own-turn' : ''}`} style={arc(s / clock.seconds, hurry)} onClick={onPause}
    aria-label={`${shown === who ? 'Du hast' : `${names[shown]} hat`} noch ${Math.max(0, Math.ceil(s))} Sekunden. Antippen für Pause.`}><span><b>{clockText(s)}</b><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><path d="M2 1v8M8 1v8" stroke="currentColor" strokeWidth="3" /></svg></span></button>;
}

/** Ohne Zeitlimit sitzt an der Stelle der Uhr ein Pausenknopf. */
export const PauseButton = ({ busy, onPause }: { busy: boolean; onPause: () => void }) => <button type="button" className="round pause-button" aria-label="Partie für alle anhalten" disabled={busy} onClick={onPause}>
  <svg viewBox="0 0 10 10" width="17" height="17" aria-hidden="true"><path d="M2.6 1.2v7.6M7.4 1.2v7.6" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" /></svg></button>;

/** Karte während der Pause; jede Person im Raum kann weiterspielen lassen. */
export function PauseCard({ by, who, names, busy, onResume, onMenu }: { by: number; who: number; names: string[]; busy: boolean; onResume: () => void; onMenu: () => void }) {
  return <div className="pause-cover" role="dialog" aria-label="Pause"><div className="pause-card">
    <h2>Pause</h2>
    <p>{by < 0 ? 'Es war gerade niemand da, darum hat das Spiel angehalten.' : by === who ? 'Du hast die Partie angehalten.' : `${names[by]} hat die Partie angehalten.`} Die Zeit steht für alle still.</p>
    <button type="button" className="primary" disabled={busy} onClick={onResume}>Weiterspielen</button>
    <button type="button" onClick={onMenu}>Menü</button>
  </div></div>;
}
