import { useState } from 'react';
import { Modal } from './Modal';
import { currentSize, setSize, SIZES } from './size';
import { setSound, soundOn } from './sound';

export function Settings({ onClose }: { onClose: () => void }) {
  const [size, showSize] = useState(currentSize);
  const [sound, showSound] = useState(soundOn);
  return (
    <Modal title="Einstellungen" onClose={onClose}>
      <h3>Schrift und Bilder</h3>
      <div className="sizes" role="radiogroup" aria-label="Schrift und Bilder">{SIZES.map((s, i) => <button type="button" key={s.id} role="radio" aria-checked={size === s.id} className={size === s.id ? 'selected' : ''}
        onClick={() => { setSize(s.id); showSize(s.id); }}><b style={{ fontSize: 18 + i * 7 }}>Aa</b>{s.name}</button>)}</div>
      <p className="tip">Gilt nur auf deinem Gerät. Bei „Groß“ und „Sehr groß“ sind Steine und Tiere auf Reiter verteilt, damit die Bilder größer sein können. Hältst du eine Tierkarte länger gedrückt, siehst du sie ganz groß.</p>
      <h3>Mehr Platz für die Insel</h3>
      <p className="tip">Tippe auf die Insel oder wische die Ablage nach unten, dann klappt sie weg. Ein Tipp auf die schmale Leiste holt sie zurück. Beim Bauen tippst du dafür aufs Meer.</p>
      <h3>Ton</h3>
      <div className="actions"><button type="button" aria-pressed={sound} onClick={() => { setSound(!sound); showSound(!sound); }}>Naturgeräusche: {sound ? 'an' : 'aus'}</button></div>
    </Modal>
  );
}
