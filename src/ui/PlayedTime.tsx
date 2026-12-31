import { useEffect, useState } from 'react';
import { serverNow } from '../online/client';
import { playedMs, type Played } from '../online/played';

const KEY = 'inselidyll.spielzeit.v1';
export const loadPlayed = () => { try { return localStorage.getItem(KEY) !== 'aus'; } catch { return true; } };

/** 3:07 oder 1:02:45 */
export const playedText = (ms: number) => {
  const s = Math.floor(ms / 1000), two = (n: number) => String(n).padStart(2, '0'), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};

/** Laufende Spielzeit einer Person; zählt nur, solange sie dran ist. */
export function PlayedTime({ played, who }: { played: Played; who: number }) {
  const [, tick] = useState(0), runs = played.from[who] !== null;
  useEffect(() => { if (!runs) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, [runs]);
  return <time className={runs ? 'runs' : ''}>{playedText(playedMs(played, who, serverNow()))}</time>;
}

/** Raumeinstellung: verbrauchte Zeit je Person zeigen. */
export function PlayedPicker({ onChange }: { onChange: (on: boolean) => void }) {
  const [on, setOn] = useState(loadPlayed);
  const choose = (v: boolean) => { setOn(v); onChange(v); try { localStorage.setItem(KEY, v ? 'an' : 'aus'); } catch { /* gilt dann bis zum Neuladen */ } };
  return <section className="time" aria-labelledby="played-title"><h2 id="played-title">Verbrauchte Spielzeit</h2>
    <div className="time-row">{[true, false].map((v) => <button type="button" key={String(v)} aria-pressed={on === v} className={on === v ? 'selected' : ''} onClick={() => choose(v)}>{v ? 'Anzeigen' : 'Aus'}</button>)}</div>
    <p>{on ? 'Unter jedem Namen steht, wie lange die Person schon dran war.' : 'Es wird keine Zeit mitgezählt.'}</p></section>;
}
