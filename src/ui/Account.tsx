import { useState } from 'react';
import { Modal } from './Modal';
import { accountCode, cleanAccountCode, CODE_SIZE, createCode, login, logout, prettyCode } from '../online/account';

/** Profil-Code erstellen, auf einem anderen Gerät eingeben oder dieses Gerät abmelden. */
export function Account({ islands, onChange, onClose }: { islands: number; onClose: () => void; onChange: () => void }) {
  const [code, setCode] = useState(accountCode);
  const [typed, setTyped] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const run = async (work: () => Promise<string>) => {
    setBusy(true); setNote(null);
    try { const text = await work(); setNote(text ? { text } : null); } catch (e) { setNote({ text: (e as Error).message, bad: true }); } finally { setCode(accountCode()); setBusy(false); onChange(); }
  };
  const share = async () => {
    const text = `Mein Profil-Code für Inselidyll: ${prettyCode(code)}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
      else { await navigator.clipboard.writeText(prettyCode(code)); setNote({ text: 'Code kopiert.' }); }
    } catch (e) { if ((e as Error).name !== 'AbortError') setNote({ text: 'Kopieren ging nicht. Schreib dir den Code auf.', bad: true }); }
  };
  return (
    <Modal title="Auf anderen Geräten spielen" onClose={onClose}><div className="account">
      {code ? <>
        <p>Dein persönlicher Code. Gib ihn auf dem anderen Gerät unter „Mein Profil“ ein.</p>
        <p className="code" aria-label={`Profil-Code ${prettyCode(code)}`}>{prettyCode(code)}</p>
        <p className="calm small">Bewahre ihn gut auf: Wer ihn kennt, kann als du spielen. Ohne ihn kommst du nicht mehr an dein Profil, wenn dieses Gerät verloren geht.</p>
        {leaving ? <><p>Dein Profil bleibt gesichert. Auf diesem Gerät ist es danach leer, bis du den Code wieder eingibst.</p>
          <button type="button" className="primary" disabled={busy} onClick={() => void run(async () => { await logout(); setLeaving(false); return 'Dieses Gerät ist abgemeldet.'; })}>Ich habe den Code, abmelden</button>
          <button type="button" disabled={busy} onClick={() => setLeaving(false)}>Zurück</button></>
        : <div className="pair"><button type="button" onClick={() => void share()}>Code senden</button><button type="button" disabled={busy} onClick={() => setLeaving(true)}>Abmelden</button></div>}
      </> : <>
        <p>Bisher liegt dein Profil nur in diesem Browser. Mit einem Code ist es gesichert und du kannst es überall öffnen.</p>
        <button type="button" className="primary" disabled={busy} onClick={() => void run(async () => { await createCode(); return ''; })}>{busy && !typed ? 'Einen Moment …' : 'Meinen Code erstellen'}</button>
        <p className="or">oder du hast schon einen Code</p>
        <form className="join" onSubmit={(e) => { e.preventDefault(); void run(async () => { await login(cleanAccountCode(typed)); setTyped(''); return 'Willkommen zurück!'; }); }}>
          <input aria-label="Profil-Code" placeholder="K7M4-P2XQ" value={typed} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setTyped(prettyCode(cleanAccountCode(e.target.value)))} />
          <button type="submit" disabled={busy || cleanAccountCode(typed).length < CODE_SIZE}>Anmelden</button></form>
        {islands > 0 && typed && <p className="calm small">Die {islands === 1 ? 'Insel' : `${islands} Inseln`} von diesem Gerät {islands === 1 ? 'kommt' : 'kommen'} in das Profil dazu.</p>}
      </>}
      {note && <p className={note.bad ? 'error' : 'calm'} role="status">{note.text}</p>}
    </div></Modal>
  );
}
