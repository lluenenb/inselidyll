import { placesOf } from '../engine/game';
import '../profile.css';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { animal, ANIMALS, PACKS } from '../engine/animals';
import { accountCode, accountReady, sync, SYNCED } from '../online/account';
import { lastLook, lastName, rememberLook, rememberName } from '../online/client';
import { LOOKS } from '../online/protocol';
import { animalImage } from '../scene/cardArt';
import type { Insets } from '../scene/BoardScene';
import { setLand } from '../scene/models';
import { islandThumb } from '../scene/thumbs';
import { hasWebGL } from '../scene/webgl';
import { Account } from './Account';
import { albumStats, loadAlbum, playersOf, totalsOf, type Memory } from './album';
import { BoardView } from './BoardView';
import { BackIcon, CameraIcon, NextIcon } from './icons';
import { LookPicker } from './LookPicker';
import { PeopleTabs } from './PeopleTabs';
import { PhotoSheet } from './PhotoSheet';
import { RANKS } from './Result';
import { ScoreSheet } from './ScoreSheet';
import { loadBest } from './storage';

export const ownLook = () => (LOOKS.includes(lastLook()) ? lastLook() : LOOKS[0]);
const day = (m: Memory) => new Date(m.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
const placing = (memory: Memory, i: number) => { const places = placesOf(playersOf(memory)); return places[i] > 1 ? `Platz ${places[i]} von ${places.length}` : places.filter((n) => n === 1).length > 1 ? 'Geteilter Sieg' : 'Gewonnen'; };
const CURRENT = new Set([...ANIMALS, ...PACKS.flatMap((p) => p.animals)].map((a) => a.name)), ALL = CURRENT.size;

/** Name, Tier, Zahlen und alle fertigen Inseln dieses Geräts. */
export function Profile({ onMenu }: { onMenu: () => void }) {
  const [album, setAlbum] = useState(loadAlbum);
  const stats = useMemo(() => albumStats(album), [album]);
  const [name, setName] = useState(lastName);
  const [look, setLook] = useState(ownLook);
  const [devices, setDevices] = useState(false);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  // Beim Öffnen und Schließen mit dem Server abgleichen, wenn es einen Code gibt.
  useEffect(() => {
    const seen = () => { setAlbum((old) => { const now = loadAlbum(); return now.length === old.length && now[0]?.date === old[0]?.date ? old : now; }); if (!(document.activeElement instanceof HTMLInputElement)) { setName(lastName()); setLook(ownLook()); } };
    addEventListener(SYNCED, seen);
    void sync().catch(() => {});
    return () => { removeEventListener(SYNCED, seen); void sync().catch(() => {}); };
  }, []);
  const list = useRef<HTMLElement>(null), scrolled = useRef(0);
  useLayoutEffect(() => { if (open === null && list.current) list.current.scrollTop = scrolled.current; }, [open]);
  if (open === null) setLand('wiese');
  if (open !== null) return <Visit album={album} start={open} onClose={() => setOpen(null)} />;
  const record = Math.max(stats.record, loadBest()), kinds = stats.lodgers.filter(({ id }) => CURRENT.has(animal(id).name)).length;
  return (
    <main className="lobby profile" ref={list} onScroll={(e) => { scrolled.current = e.currentTarget.scrollTop; }}>
      <div className="lobby-box">
        <header><button type="button" className="round" aria-label="Zurück" onClick={onMenu}><BackIcon /></button><h1>Mein Profil</h1></header>
        <div className="self">
          <button type="button" aria-label={`Dein Tier: ${animal(look).name}. Ändern`} onClick={() => setPicking(true)}><img src={animalImage(look)} alt="" /><span>Ändern</span></button>
          <label>Dein Name<input value={name} maxLength={16} autoComplete="off" placeholder="Wie heißt du?" onChange={(e) => { setName(e.target.value); rememberName(e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
        </div>
        {accountReady && <button type="button" className="devices" onClick={() => setDevices(true)}><span>{accountCode() ? 'Mein Profil-Code' : 'Auf anderen Geräten spielen'}<small>{accountCode() ? 'Dein Profil ist gesichert' : 'Code erstellen oder eingeben'}</small></span><NextIcon /></button>}
        <dl className="numbers">
          <div><dd>{record}</dd><dt>Rekord</dt></div>
          <div><dd>{stats.games}</dd><dt>{stats.games === 1 ? 'Insel' : 'Inseln'}</dt></div>
          {stats.shared > 0 && <div><dd>{stats.wins}<small> von {stats.shared}</small></dd><dt>gewonnen</dt></div>}
          <div><dd>{kinds}<small> von {ALL}</small></dd><dt>Tierarten</dt></div>
        </dl>
        {kinds > 0 && <section><h2>Lieblingstiere</h2><ul className="lodgers">{stats.lodgers.slice(0, 5).map(({ id, n }) => <li key={id}><img src={animalImage(id)} alt="" /><span>{animal(id).name}</span><b>{n}×</b></li>)}</ul></section>}
        <section><h2>Meine Inseln</h2>
          {album.length ? <ul className="islands">{album.map((m, i) => <Island key={m.date} memory={m} onOpen={() => setOpen(i)} />)}</ul>
          : <p className="calm">Hier ist noch nichts. Sobald du eine Partie zu Ende spielst, steht deine Insel hier und du kannst sie dir jederzeit wieder ansehen.</p>}
        </section>
        <p className="calm small">Aufgehoben werden die letzten 80 Inseln.</p>
      </div>
      {devices && <Account islands={album.length} onClose={() => setDevices(false)} onChange={() => { setAlbum(loadAlbum()); setName(lastName()); setLook(ownLook()); }} />}
      {picking && <LookPicker look={look} onPick={(id) => { setLook(id); rememberLook(id); }} onClose={() => setPicking(false)} />}
    </main>
  );
}

function Island({ memory, onOpen }: { memory: Memory; onOpen: () => void }) {
  const [url, setUrl] = useState('');
  const box = useRef<HTMLLIElement>(null), totals = totalsOf(memory), { me, names, looks } = memory;
  // Gerechnet wird erst, was in Sichtweite kommt.
  useEffect(() => {
    if (!hasWebGL) return;
    let gone = false;
    const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); islandThumb(memory.players[me].cells, memory.land).then((u) => { if (!gone) setUrl(u); }, () => {}); }, { root: box.current!.closest('.profile'), rootMargin: '300px' });
    o.observe(box.current!);
    return () => { gone = true; o.disconnect(); };
  }, []);
  return <li ref={box}><button type="button" onClick={onOpen} aria-label={`Insel vom ${day(memory)} mit ${totals[me]} Punkten ansehen`}>
    <span className="thumb">{url && <img src={url} alt="" />}<b>{totals[me]}</b></span>
    <strong>{names ? placing(memory, me) : 'Allein'}</strong>
    <span className="when">{new Date(memory.date).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
    {names && <span className="with">{looks.map((l, i) => i !== me && <img key={i} src={animalImage(l)} alt={names[i]} />)}</span>}
  </button></li>;
}

/** Eine fertige Partie in Ruhe ansehen und durch die Sammlung blättern. */
function Visit({ album, start, onClose }: { album: Memory[]; start: number; onClose: () => void }) {
  const [at, setAt] = useState(start), memory = album[at];
  setLand(memory.land ?? 'wiese');
  const [who, setWho] = useState(memory.me);
  const [sheet, setSheet] = useState<'points' | 'photo' | null>(null);
  const [insets, setInsets] = useState<Insets>({ top: 80, right: 0, bottom: 200 });
  const root = useRef<HTMLElement>(null), top = useRef<HTMLElement>(null), base = useRef<HTMLDivElement>(null);
  const { me, names, looks } = memory, players = useMemo(() => playersOf(memory), [memory]), totals = totalsOf(memory);
  const around = useMemo(() => (names ? { islands: players.map((p) => p.cells), names, at: who } : null), [players, names, who]);
  const turn = (to: number) => { setAt(to); setWho(album[to].me); };
  useLayoutEffect(() => {
    const measure = () => {
      const r = root.current!.getBoundingClientRect(), t = top.current!.getBoundingClientRect(), b = base.current!.getBoundingClientRect(), beside = b.left > r.width * 0.45;
      const next = { top: Math.round(t.bottom), right: beside ? Math.round(r.right - b.left) : 0, bottom: beside ? 16 : Math.round(r.bottom - b.top) };
      setInsets((old) => (old.top === next.top && old.right === next.right && old.bottom === next.bottom ? old : next));
    };
    const o = new ResizeObserver(measure);
    [root, top, base].forEach((e) => o.observe(e.current!));
    measure();
    return () => o.disconnect();
  }, []);
  const lodgers = players[who].cards.filter((c) => c.placed), rank = RANKS.find(([min]) => totals[who] >= min)!;
  return (
    <main className="visit" ref={root}>
      <BoardView key={at} around={around} onVisit={setWho} cells={players[who].cells} island={at * 10 + who} time={0.42} insets={insets} spin />
      <header ref={top}><button type="button" className="round" aria-label="Zurück zum Profil" onClick={onClose}><BackIcon /></button>
        <div><h1>{who === me ? 'Deine Insel' : `Insel von ${names?.[who]}`}</h1><p>{day(memory)}</p></div></header>
      <div className="visit-base" ref={base}>
        {names && <PeopleTabs names={names} looks={looks} who={me} at={who} onPick={setWho} />}
        <div className="verdict"><strong>{totals[who]}</strong><span>{totals[who] === 1 ? 'Punkt' : 'Punkte'}<b>{names ? placing(memory, who) : rank[1]}</b></span>
          <span className="faces">{lodgers.map((c) => <img key={c.id} src={animalImage(c.id)} alt={animal(c.id).name} title={animal(c.id).name} />)}</span></div>
        <div className="pair"><button type="button" onClick={() => setSheet('points')}>Punkte</button>{hasWebGL && <button type="button" className="with-icon" onClick={() => setSheet('photo')}><CameraIcon />Bild</button>}</div>
        {album.length > 1 && <nav className="leaf"><button type="button" className="round" aria-label="Neuere Insel" disabled={at === 0} onClick={() => turn(at - 1)}><BackIcon /></button><span>{at + 1} von {album.length}</span><button type="button" className="round" aria-label="Ältere Insel" disabled={at === album.length - 1} onClick={() => turn(at + 1)}><NextIcon /></button></nav>}
      </div>
      {sheet === 'points' && <ScoreSheet done players={players} names={names} looks={looks} who={me} at={who} onPick={setWho} onClose={() => setSheet(null)} />}
      {sheet === 'photo' && <PhotoSheet players={players} names={names} looks={looks} who={me} start={who} date={new Date(memory.date)} onClose={() => setSheet(null)} />}
    </main>
  );
}
