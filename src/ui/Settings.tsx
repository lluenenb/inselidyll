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
      <p className="tip">Gilt nur auf deinem Gerät. Hältst du eine Tierkarte länger gedrückt, siehst du sie ganz groß.</p>
      <h3>Ton</h3>
      <div className="actions"><button type="button" aria-pressed={sound} onClick={() => { setSound(!sound); showSound(!sound); }}>Naturgeräusche: {sound ? 'an' : 'aus'}</button></div>
    </Modal>
  );
}
