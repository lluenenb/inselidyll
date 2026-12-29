import { useState } from 'react';
import { Modal } from './Modal';
import { currentSize, setSize, SIZES } from './size';
import { CHANNELS, setSound, soundOn } from './sound';

export function Settings({ onClose }: { onClose: () => void }) {
  const [size, showSize] = useState(currentSize);
  const [sounds, showSounds] = useState(() => CHANNELS.map((c) => soundOn(c.id)));
  return (
    <Modal title="Einstellungen" onClose={onClose}>
      <h3>Schrift und Bilder</h3>
      <div className="sizes" role="radiogroup" aria-label="Schrift und Bilder">{SIZES.map((s, i) => <button type="button" key={s.id} role="radio" aria-checked={size === s.id} className={size === s.id ? 'selected' : ''}
        onClick={() => { setSize(s.id); showSize(s.id); }}><b style={{ fontSize: 18 + i * 7 }}>Aa</b>{s.name}</button>)}</div>
      <p className="tip">Gilt nur auf deinem Gerät. Auf dem Tablet wächst alles schon mit dem Bildschirm mit. Auf dem Handy sind bei „Groß“ und „Sehr groß“ Steine und Tiere auf Reiter verteilt, damit die Bilder größer sein können. Hältst du eine Tierkarte länger gedrückt, siehst du sie ganz groß.</p>
      <h3>Mehr Platz für die Insel</h3>
      <p className="tip">Tippe auf die Insel oder wische die Ablage nach unten, dann klappt sie weg. Ein Tipp auf die schmale Leiste holt sie zurück. Beim Bauen tippst du dafür aufs Meer.</p>
      <h3>Ton</h3>
      <div className="switches">{CHANNELS.map((c, i) => <button type="button" key={c.id} role="switch" aria-checked={sounds[i]} className={`switch${sounds[i] ? ' on' : ''}`}
        onClick={() => { setSound(c.id, !sounds[i]); showSounds(CHANNELS.map((x) => soundOn(x.id))); }}>{c.name}<i aria-hidden="true" /></button>)}</div>
      <p className="tip">Hörst du beim iPhone nichts, prüfe den Stummschalter.</p>
    </Modal>
  );
}
