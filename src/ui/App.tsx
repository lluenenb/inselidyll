import '../clock.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cellAt } from '../engine/board';
import { emptyBoard, newGame } from '../engine/game';
import type { Stone } from '../engine/landscape';
import { BoardView } from './BoardView';
import { sync, SYNCED } from '../online/account';
import { lastName, lastRoom, onlineReady, quitRoom, rememberRoom, send } from '../online/client';
import { BotGame } from './BotGame';
import { BotPicker, castBots, loadBotChoice } from './bots';
import { cleanCode, type RoomView } from '../online/protocol';
import { GameScreen } from './GameScreen';
import { Lobby } from './Lobby';
import { LeaveSheet } from './LeaveSheet';
import { GearIcon, InfoIcon, NextIcon } from './icons';
import { Settings } from './Settings';
import { uiScale } from './size';
import { animalImage } from '../scene/cardArt';
import { loadAlbum } from './album';
import { LandPicker, loadLand, loadOnly, loadPacks, PackPicker } from './packs';
import { setLand } from '../scene/models';
import { ownLook, Profile } from './Profile';
import { Points } from './Points';
import { Rules } from './Rules';
import { Modal } from './Modal';
import { loadBest, loadSession, saveSession, type Session } from './storage';
import { tutorialGame } from './tutorial';

/** Fertige Insel für das Hauptmenü. */
function showcase() {
  const b = emptyBoard();
  const put = (q: number, r: number, stack: Stone[], animal: string | null = null) => { b[cellAt(q, r)] = { stack, animal }; };
  put(-1, -2, ['rock', 'rock', 'rock'], 'vulture'); put(0, -2, ['rock', 'rock']); put(1, -2, ['wood', 'wood', 'leaf']); put(2, -2, ['wood', 'leaf']);
  put(-2, -1, ['rock']); put(-1, -1, ['rock', 'rock']); put(0, -1, ['wood', 'wood', 'leaf'], 'wolf'); put(1, -1, ['wood', 'leaf']); put(2, -1, ['leaf']);
  put(-3, 0, ['wood', 'leaf']); put(-2, 0, ['water']); put(-1, 0, ['water'], 'kingfisher'); put(0, 0, ['wood', 'leaf']); put(1, 0, ['rock', 'house']); put(2, 0, ['field']);
  put(-3, 1, ['leaf']); put(-2, 1, ['field']); put(-1, 1, ['water']); put(0, 1, ['water']); put(1, 1, ['field'], 'ladybird');
  put(-3, 2, ['field']); put(-2, 2, ['wood', 'house'], 'peacock'); put(-1, 2, ['leaf']); put(0, 2, ['water']);
  return b;
}

type Screen = { name: 'menu'; /** Gleich die Auswahl für eine neue Partie zeigen. */ fresh?: boolean } | { name: 'profile' } | { name: 'online'; code: string } | { name: 'game'; id: number; session: Session; tutorial: boolean };

/** Einladungslinks enden auf #raum-CODE. */
const invitation = () => (onlineReady ? cleanCode(location.hash.match(/^#raum-(\w+)/)?.[1] ?? '') : '');

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (invitation() ? { name: 'online', code: invitation() } : { name: 'menu' }));
  useEffect(() => {
    const go = () => { const code = invitation(); if (code) setScreen({ name: 'online', code }); };
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);
  useEffect(() => void sync().catch(() => {}), []);
  const open = (session: Session, tutorial = false) => setScreen({ name: 'game', id: Date.now(), session, tutorial });
  const fresh = () => {
    const choice = loadBotChoice(), n = choice.count + 1;
    open({ base: newGame(n, Math.floor(Math.random() * 2 ** 31), n > 1 ? 'turns' : 'overlap', loadPacks(), loadOnly(), loadLand()), actions: [], bots: n > 1 ? castBots(choice, lastName(), ownLook()) : undefined });
  };
  if (screen.name === 'game' && screen.session.bots) return <BotGame key={screen.id} start={screen.session} onMenu={() => setScreen({ name: 'menu' })} onNew={() => setScreen({ name: 'menu', fresh: true })} />;
  if (screen.name === 'game') {
    return <GameScreen key={screen.id} start={screen.session} tutorial={screen.tutorial} onMenu={() => setScreen({ name: 'menu' })} onNew={() => setScreen({ name: 'menu', fresh: true })} />;
  }
  if (screen.name === 'online') return <Lobby key={screen.code} invited={screen.code} onMenu={() => setScreen({ name: 'menu' })} />;
  if (screen.name === 'profile') return <Profile onMenu={() => setScreen({ name: 'menu' })} />;
  return <Menu fresh={!!screen.fresh} onProfile={() => setScreen({ name: 'profile' })} onOnline={(code) => setScreen({ name: 'online', code })} onNew={fresh} onResume={open} onTutorial={() => open({ base: tutorialGame(), actions: [] }, true)} />;
}

/** Quer auf dem Tablet stehen die Knöpfe neben der Insel, sonst darunter. */
const menuInsets = (nav?: HTMLElement | null) => {
  const s = uiScale(), beside = innerWidth > innerHeight && innerWidth >= 900 && innerHeight >= 600;
  return beside ? { top: 125 * s, right: 390 * s, bottom: 30 } : { top: 150 * Math.min(1.25, s), right: 0, bottom: nav ? Math.min(innerHeight * 0.56, innerHeight - nav.getBoundingClientRect().top) : 290 * s };
};

function Menu({ fresh, onNew, onResume, onTutorial, onOnline, onProfile }: { fresh: boolean; onProfile: () => void; onOnline: (code: string) => void; onNew: () => void; onResume: (s: Session) => void; onTutorial: () => void }) {
  setLand('wiese');
  const [rules, setRules] = useState(false);
  const [points, setPoints] = useState(false);
  const [settings, setSettings] = useState(false);
  const [asking, setAsking] = useState(fresh);
  const [dropping, setDropping] = useState(false);
  const [leaving, setLeaving] = useState<RoomView | null>(null);
  const [room, setRoom] = useState(lastRoom);
  const [error, setError] = useState('');
  /** Erst nachsehen, wer noch im Raum ist. Ist er schon weg, reicht ein kurzer Hinweis. */
  const leave = () => {
    setError('');
    send({ type: 'get', code: room }).then(setLeaving, (e: Error) => {
      if (/^(Diesen Raum gibt es nicht|Du gehörst nicht|Du hast dieses Spiel)/.test(e.message)) { rememberRoom(''); setRoom(''); setError('Den Raum gibt es nicht mehr.'); } else setError(e.message);
    });
  };
  const [saved, setSaved] = useState(loadSession);
  const [, refresh] = useState(0);
  useEffect(() => {
    const seen = () => { setRoom(lastRoom()); refresh((n) => n + 1); };
    addEventListener(SYNCED, seen);
    return () => removeEventListener(SYNCED, seen);
  }, []);
  const best = loadBest(), islands = loadAlbum().length;
  const cells = useMemo(showcase, []);
  const [insets, setInsets] = useState(() => menuInsets());
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { const fit = () => setInsets(menuInsets(nav.current)), o = new ResizeObserver(fit); o.observe(nav.current!); addEventListener('resize', fit); return () => { o.disconnect(); removeEventListener('resize', fit); }; }, []);
  return (
    <main className="menu">
      <button type="button" className="round info" aria-label="So gibt es Punkte" onClick={() => setPoints(true)}><InfoIcon /></button>
      <button type="button" className="round gear" aria-label="Einstellungen" onClick={() => setSettings(true)}><GearIcon /></button>
      <div className="menu-title"><h1>Inselidyll</h1><p>Baue deine Insel und locke Tiere an.</p></div>
      <BoardView cells={cells} time={0.3} insets={insets} spin />
      <nav className={`menu-nav${asking ? " asking" : ""}`} ref={nav}>
        {asking ? <><BotPicker /><LandPicker /><section className="time"><h2>Tiere</h2><p>Zu den 32 Originalen kannst du Pakete dazunehmen.</p></section><PackPicker />{saved && <p>Deine laufende Partie geht beim Start verloren.</p>}<button type="button" className="primary" onClick={onNew}>Partie starten</button><button type="button" onClick={() => setAsking(false)}>Zurück</button></>
        : <>
          {saved && <button type="button" className="primary" onClick={() => onResume(saved)}>Partie weiterspielen</button>}
          <button type="button" className={saved ? '' : 'primary'} onClick={() => setAsking(true)}>{saved ? 'Neue Partie' : 'Allein oder gegen Computer'}</button>
          {saved && <button type="button" onClick={() => setDropping(true)}>Partie löschen</button>}
          {onlineReady && <button type="button" onClick={() => onOnline(room)}>{room ? `Zurück in Raum ${room}` : 'Zusammen spielen'}</button>}
          {onlineReady && room && <button type="button" onClick={leave}>Spiel verlassen</button>}
          {error && <p role="status">{error}</p>}
          <div className="pair"><button type="button" onClick={onTutorial}>Tutorial</button><button type="button" onClick={() => setRules(true)}>Regeln</button></div>
          <button type="button" className="to-profile" onClick={onProfile}><img src={animalImage(ownLook())} alt="" /><span>Mein Profil<small>{[islands > 0 && `${islands} ${islands === 1 ? 'Insel' : 'Inseln'}`, best > 0 && `Rekord ${best}`].filter(Boolean).join(' · ') || 'Hier sammelst du deine Inseln'}</small></span><NextIcon /></button></>}
      </nav>
      {leaving && <LeaveSheet room={leaving} onQuit={async (type) => { await quitRoom(type, room); setRoom(''); setLeaving(null); }} onClose={() => setLeaving(null)} />}
      {dropping && <Modal title="Partie löschen?" onClose={() => setDropping(false)}><div className="actions">
        <p>Deine angefangene Partie {saved?.bots ? `gegen ${saved.bots.names.slice(1).join(', ').replace(/, ([^,]*)$/, ' und $1')} ` : ''}ist dann weg. Deine fertigen Inseln im Profil bleiben.</p>
        <button type="button" className="primary" onClick={() => { saveSession(null); setSaved(null); setDropping(false); }}>Löschen</button><button type="button" onClick={() => setDropping(false)}>Behalten</button></div></Modal>}
      {settings && <Settings onClose={() => setSettings(false)} />}
      {points && <Points onClose={() => setPoints(false)} />}
      {rules && <Rules onClose={() => setRules(false)} />}
    </main>
  );
}
