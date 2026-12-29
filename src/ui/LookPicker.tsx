import { useEffect, useState } from 'react';
import { animal } from '../engine/animals';
import { LOOKS } from '../online/protocol';
import { animalImage } from '../scene/cardArt';
import { Modal } from './Modal';

/** Auswahl des eigenen Tiers. Was andere im Raum schon haben, ist gesperrt. */
export function LookPicker({ look, taken = [], onPick, onClose }: { look: string; taken?: string[]; onPick: (id: string) => void; onClose: () => void }) {
  // Die Bilder entstehen erst beim Öffnen, deshalb nach und nach.
  const [ready, setReady] = useState(8);
  useEffect(() => { if (ready >= LOOKS.length) return; const t = setTimeout(() => setReady(ready + 4), 30); return () => clearTimeout(t); }, [ready]);
  return (
    <Modal title="Wer möchtest du sein?" onClose={onClose}>
      <div className="looks">{LOOKS.map((id, i) => <button type="button" key={id} aria-pressed={id === look} disabled={taken.includes(id)} className={id === look ? 'selected' : ''} onClick={() => { onPick(id); onClose(); }}>
        {i < ready ? <img src={animalImage(id)} alt="" /> : <i />}<span>{animal(id).name}</span></button>)}</div>
    </Modal>
  );
}
