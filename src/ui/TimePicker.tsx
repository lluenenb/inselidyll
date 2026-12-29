import '../clock.css';
import { useState } from 'react';
import { MAX_SECONDS, MIN_SECONDS, validSeconds } from '../online/clock';

const KEY = 'inselidyll.zugzeit.v1';
const CHOICES = [null, 30, 60, 90];
/** Zuletzt gewählte Zeit pro Zug in Sekunden, `null` ohne Timer. */
export function loadSeconds(): number | null {
  try { return validSeconds(Number(localStorage.getItem(KEY))); } catch { return null; }
}

/** Zeit pro Zug: Schnellwahl oder eigene Sekunden eintippen. */
export function TimePicker({ onChange }: { onChange: (seconds: number | null) => void }) {
  const [seconds, setSeconds] = useState(loadSeconds);
  const [text, setText] = useState(() => (seconds && !CHOICES.includes(seconds) ? String(seconds) : ''));
  const choose = (s: number | null) => {
    setSeconds(s); onChange(s);
    try { s ? localStorage.setItem(KEY, String(s)) : localStorage.removeItem(KEY); } catch { /* gilt dann bis zum Neuladen */ }
  };
  const typed = text !== '';
  return <section className="time" aria-label="Zeit pro Zug">
    <h2>Zeit pro Zug</h2>
    <div className="time-row">
      {CHOICES.map((c) => <button type="button" key={c ?? 0} aria-pressed={!typed && seconds === c} className={!typed && seconds === c ? 'selected' : ''} onClick={() => { setText(''); choose(c); }}>{c ? `${c} s` : 'Ohne'}</button>)}
      <label className={typed ? 'selected' : ''}><input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} placeholder="Eigene" aria-label="Eigene Zeit in Sekunden" value={text}
        onChange={(e) => { const t = e.target.value.replace(/\D/g, ''); setText(t); choose(t ? validSeconds(Number(t)) : null); }}
        onBlur={() => { if (typed) setText(seconds ? String(seconds) : ''); }} />{typed && <span>s</span>}</label>
    </div>
    <p>{seconds ? `Ist die Zeit um, lost der Computer die restlichen Steine aus. ${typed && Number(text) !== seconds ? `Möglich sind ${MIN_SECONDS} bis ${MAX_SECONDS} Sekunden, es gelten ${seconds}.` : ''}` : 'Alle spielen in Ruhe, ohne Uhr.'}</p>
  </section>;
}
