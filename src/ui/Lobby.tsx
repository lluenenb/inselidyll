import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { follow, lastLook, lastName, rememberLook, rememberName, quitRoom, rememberRoom, send } from '../online/client';
import type { Action, Mode } from '../engine/game';
import { animal } from '../engine/animals';
import { botDue } from '../online/bots';
import { guessHidden } from '../online/hidden';
import { askBot } from './askBot';
import type { Level } from '../engine/levels';
import { LEVELS, loadBotChoice } from './bots';
import { cleanCode, CODE_LENGTH, hostOf, pausedBy, peopleOf, looksOf, LOOKS, MAX_PLAYERS, type Request, type RoomView } from '../online/protocol';
import { animalImage } from '../scene/cardArt';
import { GameScreen } from './GameScreen';
import { LandPicker, loadLand, loadOnly, loadPacks, PackPicker } from './packs';
import { setLand as showLand } from '../scene/models';
import { loadSeconds, TimePicker } from './TimePicker';
import { loadPlayed, PlayedPicker } from './PlayedTime';
import { BackIcon } from './icons';
import { LeaveSheet } from './LeaveSheet';
import { LookPicker } from './LookPicker';
import type { Table } from './tableView';

const inviteLink = (code: string) => `${location.origin}${location.pathname}#raum-${code}`;

const MODES: { id: Mode; name: string; text: string }[] = [
  { id: 'turns', name: 'Nacheinander', text: 'Alle sehen live, welche Steine genommen und wohin sie gesetzt werden.' },
  { id: 'overlap', name: 'Nebeneinander', text: 'Während du baust, wählt schon die nächste Person. Das geht schneller.' },
];

/** Tempo der Computergegner in Millisekunden: überlegen, setzen, abgeben. Meldet sich das erste Handy nicht, fragt nach `NEXT` das nächste. `MASTER_MS`: So lange denkt „Meister“ voraus. */
const THINK = 700, STEP = 520, REST = 650, NEXT = 7000, MASTER_MS = 2500;

/** Lässt Computergegner im Raum ziehen und zeigt ihre Steine nacheinander. Gerechnet wird auf einem der Handys, der Server prüft den Zug. */
function useRoomBots(room: RoomView | null, ask: (req: Request) => Promise<void>): RoomView | null {
  const g = room?.game, who = g && room.status === 'playing' && !pausedBy(g) && !g.vote ? botDue(g) : -1;
  const building = g?.draft ? g.players.findIndex((p, i) => p.building && !!g.bots?.[i]) : -1;
  const [at, setAt] = useState({ version: 0, steps: 0, tries: 0 });
  const now = at.version === room?.version ? at : { version: room?.version ?? 0, steps: 0, tries: 0 }, all = building >= 0 ? g!.draft!.length : 0;
  useEffect(() => {
    if (!room || who < 0) return;
    const more = now.steps < all, turn = Math.max(0, peopleOf(room).indexOf(room.me));
    let live = true;
    const t = setTimeout(async () => {
      if (more) return setAt({ ...now, steps: now.steps + 1 });
      const again = () => setAt({ ...now, tries: now.tries + 1 });
      const actions = building >= 0 ? undefined : await askBot(guessHidden(g!), who, g!.bots![who]!, MASTER_MS).catch(() => undefined);
      if (live) await ask({ type: 'bot', code: room.code, at: room.version, actions }).catch(() => live && again());
    }, more ? STEP : (building >= 0 ? REST : THINK) + (turn + now.tries) * NEXT);
    return () => { live = false; clearTimeout(t); };
  }, [room, who, all, now.steps, now.tries]);
  return useMemo(() => (room?.game && building >= 0 ? { ...room, game: { ...room.game, draft: room.game.draft!.slice(0, now.steps) } } : room), [room, building, now.steps]);
}

/** Raum eröffnen, beitreten, warten und gemeinsam spielen. */
export function Lobby({ invited: link, onMenu }: { invited: string; onMenu: () => void }) {
  const [invited, setInvited] = useState(link);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [name, setName] = useState(lastName);
  const [look, setLook] = useState(() => (LOOKS.includes(lastLook()) ? lastLook() : LOOKS[Math.floor(Math.random() * LOOKS.length)]));
  const [leaving, setLeaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const [code, setCode] = useState(invited);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(!!invited);
  // Läuft die Partie schon, kann man mit einem neuen Gerät einen Platz übernehmen.
  const [seats, setSeats] = useState<RoomView | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<Mode>('turns');
  const [packs, setPacks] = useState(loadPacks);
  const [only, setOnly] = useState(loadOnly);
  const [land, setLand] = useState(loadLand);
  const [seconds, setSeconds] = useState<number | null>(loadSeconds);
  const [played, setPlayed] = useState(loadPlayed);
  const version = useRef(0);
  const drafts = useRef<{ busy: boolean; next: Action[] | null }>({ busy: false, next: null });

  const receive = useCallback((v: RoomView) => {
    // Ältere Nachrichten können nach neueren ankommen.
    if (v.version < version.current || v.me < 0 || v.game?.left?.includes(v.me)) return;
    if (v.version === version.current) return;
    version.current = v.version;
    setRoom(v);
  }, []);
  const ask = useCallback(async (req: Request) => {
    const v = await send(req);
    receive(v);
    rememberRoom(v.code);
    if (location.hash !== `#raum-${v.code}`) history.replaceState(null, '', `#raum-${v.code}`);
  }, [receive]);
  const attempt = async (req: Request) => {
    setBusy(true); setError('');
    try { await ask(req); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  /** Beitreten, oder bei laufender Partie fragen, wer man ist. */
  const join = async (to: string) => {
    setBusy(true); setError('');
    try { await ask({ type: 'join', code: to, name, look }); }
    catch (e) {
      const told = (e as Error).message;
      if (!told.startsWith('Diese Partie läuft') || !(await showSeats(to))) setError(told);
    } finally { setBusy(false); }
  };
  const showSeats = async (to: string) => {
    const v = await send({ type: 'peek', code: to }).catch(() => null);
    if (!v || v.status === 'lobby' || v.me >= 0) return false;
    setMine(null); setSeats(v);
    return true;
  };

  // Wer schon im Raum sitzt, landet nach dem Neuladen direkt wieder dort.
  useEffect(() => { if (invited) void ask({ type: 'get', code: invited }).catch((e: Error) => (e.message.startsWith('Du gehörst nicht') ? showSeats(invited) : undefined)).finally(() => setBusy(false)); }, []);
  const roomCode = room?.code;
  /** Zurück zum Formular für einen neuen Raum. */
  const reset = useCallback((message = '') => {
    setSeats(null);
    version.current = 0; drafts.current = { busy: false, next: null };
    rememberRoom(''); history.replaceState(null, '', location.pathname + location.search);
    setInvited(''); setCode(''); setRoom(null); setError(message);
  }, []);
  useEffect(() => (roomCode ? follow(roomCode, receive, (moved) => reset(moved ? 'Dein Platz wird jetzt auf einem anderen Gerät gespielt.' : 'Der Raum wurde gelöscht.')) : undefined), [roomCode, receive, reset]);

  const leave = () => { rememberRoom(room?.code ?? ''); history.replaceState(null, '', location.pathname + location.search); onMenu(); };

  const quit = async (type: 'leave' | 'close') => { await quitRoom(type, room!.code); reset(); onMenu(); };

  /** Schickt immer nur den neuesten Zwischenstand; ein verlorener ist nicht schlimm. */
  const draft = async (roomId: string, actions: Action[]) => {
    const d = drafts.current;
    d.next = actions;
    if (d.busy) return;
    d.busy = true;
    while (d.next) { const now = d.next; d.next = null; await send({ type: 'draft', code: roomId, actions: now }).then(receive, () => {}); }
    d.busy = false;
  };

  const shown = useRoomBots(room, ask);
  if (room?.game) {
    const table: Table = {
      room: shown!,
      take: (display, card) => ask({ type: 'take', code: room.code, display, card }),
      adopt: (card, actions) => { drafts.current.next = null; return ask({ type: 'adopt', code: room.code, card, actions }); },
      finish: (actions) => { drafts.current.next = null; return ask({ type: 'finish', code: room.code, actions }); },
      draft: (actions) => void draft(room.code, actions),
      undo: (to) => ask({ type: 'undo', code: room.code, to }),
      vote: (yes) => ask({ type: 'vote', code: room.code, yes }),
      nudge: () => ask({ type: 'nudge', code: room.code }),
      pause: (on) => ask({ type: 'pause', code: room.code, on }),
      timeout: (actions) => { drafts.current.next = null; return ask({ type: 'timeout', code: room.code, actions }); },
      again: () => ask({ type: 'again', code: room.code }),
      quit,
    };
    return <GameScreen start={{ base: room.game, actions: room.game.players[room.me].building ? room.game.draft ?? [] : [] }} table={table} onMenu={leave} onNew={leave} />;
  }

  showLand('wiese');
  const share = async () => {
    const url = inviteLink(room!.code);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Inselidyll', text: 'Spiel mit mir Inselidyll!', url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    } catch (e) { if ((e as Error).name !== 'AbortError') setError(`Kopieren ging nicht. Der Code ist ${room!.code}.`); }
  };
  const remember = () => { rememberName(name.trim()); rememberLook(look); };
  const looks = room ? looksOf(room) : [], leads = !!room && hostOf(room) === room.me;
  const seatBot = (seat: number | null, level: Level | null) => void attempt({ type: 'seatBot', code: room!.code, seat, level });
  const pick = (id: string) => {
    setLook(id); rememberLook(id);
    if (room && id !== looks[room.me]) void attempt({ type: 'look', code: room.code, look: id });
  };

  return (
    <main className="lobby">
      <div className="lobby-box">
        <header><button type="button" className="round" aria-label="Zurück" onClick={leave}><BackIcon /></button><h1>{room ? 'Euer Raum' : seats ? 'Wer bist du?' : 'Zusammen spielen'}</h1></header>
        {room ? <>
          <p className="code" aria-label={`Raumcode ${room.code}`}>{room.code}</p>
          <button type="button" className="primary" onClick={() => void share()}>{copied ? 'Link kopiert' : 'Einladungslink teilen'}</button>
          <ul className="people">{Array.from({ length: MAX_PLAYERS }, (_, i) => <li key={i} className={room.names[i] ? '' : 'empty'}>
            {room.names[i] ? <><img src={animalImage(looks[i])} alt="" /><span>{room.names[i]}{i === room.me && ' (du)'}{room.bots[i] && !leads && <small>Computer, {LEVELS.find((l) => l.id === room.bots[i])!.name}</small>}{room.bots[i] && leads && <small>Computer</small>}</span>
              {room.bots[i] && leads && <><select aria-label={`Stufe von ${room.names[i]}`} disabled={busy} value={room.bots[i]!} onChange={(e) => seatBot(i, e.target.value as Level)}>{LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><button type="button" className="drop" aria-label={`${room.names[i]} wegschicken`} disabled={busy} onClick={() => seatBot(i, null)}>✕</button></>}{i === room.me && <button type="button" disabled={busy} onClick={() => setPicking(true)}>Tier ändern</button>}</> : <><span>Noch frei</span>{leads && i === room.names.length && <button type="button" disabled={busy} onClick={() => seatBot(null, loadBotChoice().level)}>+ Computer</button>}</>}</li>)}</ul>
          {leads && <div className="modes" role="radiogroup" aria-label="Spielweise">{MODES.map((m) => <button type="button" key={m.id} role="radio" aria-checked={mode === m.id} className={mode === m.id ? 'selected' : ''} onClick={() => setMode(m.id)}><b>{m.name}</b><span>{m.text}</span></button>)}</div>}
          {leads && <TimePicker onChange={setSeconds} />}
          {leads && <PlayedPicker onChange={setPlayed} />}
          {leads && <LandPicker onChange={setLand} />}
          {leads && <PackPicker onChange={(p, o) => { setPacks(p); setOnly(o); }} />}
          {leads ? <button type="button" className="primary" disabled={busy || room.names.length < 2} onClick={() => void attempt({ type: 'start', code: room.code, mode, packs, only, land, seconds, played })}>
            {room.names.length < 2 ? 'Warte auf Mitspielende …' : room.bots.some(Boolean) ? `Zu ${['zweit', 'dritt', 'viert', 'fünft'][room.names.length - 2]} starten` : `Mit ${room.names.length} Personen starten`}</button>
            : <p className="calm">{room.names[hostOf(room)]} startet die Partie.</p>}
          <button type="button" disabled={busy} onClick={() => setLeaving(true)}>Raum verlassen</button>
        </> : seats ? <>
          <p className="code" aria-label={`Raumcode ${seats.code}`}>{seats.code}</p>
          <p className="calm">Diese Partie läuft schon. Tippe an, wer du bist, und spiele auf diesem Gerät weiter.</p>
          <div className="who-list" role="radiogroup" aria-label="Wer bist du?">{seats.names.map((n, i) => !seats.bots[i] && <button type="button" key={i} role="radio" aria-checked={mine === i} className={mine === i ? 'selected' : ''} onClick={() => setMine(i)}><img src={animalImage(looksOf(seats)[i])} alt="" /><span>{n}</span></button>)}</div>
          <button type="button" className="primary" disabled={busy || mine === null} onClick={() => void attempt({ type: 'claim', code: seats.code, seat: mine! })}>{mine === null ? 'Wähle deinen Namen' : `Als ${seats.names[mine]} weiterspielen`}</button>
          {mine !== null && <p className="calm">Lief {seats.names[mine]} bisher auf einem anderen Gerät, endet die Partie dort.</p>}
          <button type="button" disabled={busy} onClick={() => { setSeats(null); setInvited(''); setCode(''); }}>Anderer Raum</button>
        </> : <>
          <button type="button" className="look" onClick={() => setPicking(true)}><img src={animalImage(look)} alt="" /><span><b>{animal(look).name}</b>Tier ändern</span></button>
          <label>Dein Name<input id="name" value={name} maxLength={16} autoComplete="nickname" onChange={(e) => setName(e.target.value)} /></label>
          {invited ? <button type="button" className="primary" disabled={busy || !name.trim()} onClick={() => { remember(); void join(invited); }}>Raum {invited} beitreten</button> : <>
            <button type="button" className="primary" disabled={busy || !name.trim()} onClick={() => { remember(); void attempt({ type: 'create', name, look }); }}>Neuen Raum eröffnen</button>
            <p className="or">oder mit Code beitreten</p>
            <div className="join"><input id="code" aria-label="Raumcode" placeholder="Code" value={code} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(cleanCode(e.target.value))} />
              <button type="button" disabled={busy || !name.trim() || code.length < CODE_LENGTH} onClick={() => { remember(); void join(code); }}>Beitreten</button></div></>}
          <p className="calm">2 bis 5 Plätze, ohne Anmeldung. Freie Plätze kannst du mit Computergegnern füllen. Dein Name ist nur im Raum sichtbar.</p>
        </>}
        {leaving && room && <LeaveSheet room={room} onQuit={quit} onClose={() => setLeaving(false)} />}
        {picking && <LookPicker look={room ? looks[room.me] : look} taken={looks.filter((_, i) => i !== room?.me)} onPick={pick} onClose={() => setPicking(false)} />}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </main>
  );
}
