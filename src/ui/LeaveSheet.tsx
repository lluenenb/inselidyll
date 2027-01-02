import { useState } from 'react';
import { hostOf, peopleOf, type RoomView } from '../online/protocol';
import { Modal } from './Modal';

/** Spiel verlassen. Wer den Raum leitet, kann ihn auch für alle löschen. */
export function LeaveSheet({ room, onQuit, onClose }: { room: RoomView; onQuit: (type: 'leave' | 'close') => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const quit = (type: 'leave' | 'close') => { setBusy(true); setError(''); onQuit(type).catch((e: Error) => { setError(e.message); setBusy(false); }); };
  const others = peopleOf(room).filter((i) => i !== room.me).map((i) => room.names[i]), host = hostOf(room), leads = host === room.me, playing = room.status === 'playing';
  return <Modal title={playing ? 'Spiel verlassen?' : 'Raum verlassen?'} onClose={onClose}><div className="actions">
    {others.length ? <>
      <p>{others.join(', ').replace(/, ([^,]*)$/, ' und $1')} {others.length > 1 ? 'sehen' : 'sieht'}, dass du gehst.{playing && ` Der Computer übernimmt deine Züge, damit es weitergeht.`}{leads ? ` Danach leitet ${others[0]} den Raum.` : ` Löschen kann den Raum nur ${room.names[host]}.`}</p>
      <button type="button" className="primary" disabled={busy} onClick={() => quit('leave')}>Nur ich gehe</button>
      {leads && <button type="button" disabled={busy} onClick={() => quit('close')}>Für alle löschen</button>}
    </> : <>
      <p>Außer dir ist niemand mehr da. Wenn du gehst, wird der Raum gelöscht.</p>
      <button type="button" className="primary" disabled={busy} onClick={() => quit('leave')}>Verlassen und löschen</button>
    </>}
    <button type="button" disabled={busy} onClick={onClose}>Zurück</button>
    {error && <p className="error" role="alert">{error}</p>}</div></Modal>;
}
