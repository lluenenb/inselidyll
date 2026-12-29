import { useEffect, useState } from 'react';
import type { Player } from '../engine/game';
import { islandPhoto } from '../scene/photo';
import { Modal } from './Modal';
import { PeopleTabs } from './PeopleTabs';

const LIGHT = [{ time: 0.42, name: 'Am Tag' }, { time: 1, name: 'Am Abend' }];

/** Vorschau der Postkarte; gespeichert oder geteilt wird erst auf Knopfdruck. */
export function PhotoSheet({ players, names, looks, who, start, date, onClose }: { players: Player[]; names?: string[]; looks: string[]; who: number; start: number; date: Date; onClose: () => void }) {
  const [at, setAt] = useState(start);
  const [light, setLight] = useState(0);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stale = false, url = '';
    setPhoto(null); setError('');
    // Erst das Fenster zeigen, dann rechnen.
    const t = setTimeout(() => {
      islandPhoto({ player: players[at], title: names ? `Insel von ${names[at]}` : 'Meine Insel', date, time: LIGHT[light].time }).then((blob) => {
        if (stale) return;
        url = URL.createObjectURL(blob);
        const who = names ? `-${names[at].replace(/[^\p{L}\p{N}]+/gu, '')}` : '';
        setPhoto({ url, file: new File([blob], `Inselidyll${who}-${date.toLocaleDateString('sv')}.jpg`, { type: 'image/jpeg' }) });
      }, () => { if (!stale) setError('Das Bild ließ sich auf diesem Gerät nicht erstellen.'); });
    }, 60);
    return () => { stale = true; clearTimeout(t); if (url) URL.revokeObjectURL(url); };
  }, [at, light]);

  const share = !!photo && matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [photo.file] });
  const save = async () => {
    if (!photo) return;
    if (share) {
      try { await navigator.share({ files: [photo.file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    Object.assign(document.createElement('a'), { href: photo.url, download: photo.file.name }).click();
  };
  return <Modal title="Inselbild" onClose={onClose}>
    {names && <PeopleTabs names={names} looks={looks} who={who} at={at} onPick={setAt} />}
    <div className="photo" aria-busy={!photo && !error}>{photo ? <img src={photo.url} alt={names ? `Insel von ${names[at]} mit Punkten und Tieren` : 'Deine Insel mit Punkten und Tieren'} /> : <p>{error || 'Bild wird gemacht …'}</p>}</div>
    <div className="light" role="radiogroup" aria-label="Licht">{LIGHT.map((l, i) => <button type="button" key={l.name} role="radio" aria-checked={i === light} className={i === light ? 'selected' : ''} onClick={() => setLight(i)}>{l.name}</button>)}</div>
    <div className="actions photo-save"><button type="button" className="primary" disabled={!photo} onClick={() => void save()}>{share ? 'Speichern oder teilen' : 'Bild herunterladen'}</button></div>
  </Modal>;
}
