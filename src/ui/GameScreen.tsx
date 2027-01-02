import { serverNow } from '../online/client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { animal, habitats } from '../engine/animals';
import { adoptLate, apply, canAdopt, canTake, END_AT_FREE_CELLS, freeCells, isComplete, MAX_OPEN_CARDS, openCards, placesOf, score, type Action } from '../engine/game';
import { lastStepOn, withoutStep } from '../engine/revise';
import { sync } from '../online/account';
import { hostOf, looksOf, NUDGE_MS, pausedBy, type OnlineGame } from '../online/protocol';
import type { BoardScene, Insets } from '../scene/BoardScene';
import { animalImage } from '../scene/cardArt';
import { BoardView } from './BoardView';
import { AnimalButton, BigCard, CardPopup, EnlargeCard } from './Card';
import { hasWebGL } from '../scene/webgl';
import { rememberIsland } from './album';
import { LeaveSheet } from './LeaveSheet';
import { PhotoSheet } from './PhotoSheet';
import { ScoreSheet } from './ScoreSheet';
import { TableAnimals } from './TableAnimals';
import { PlayedTime } from './PlayedTime';
import { setLand } from '../scene/models';
import { UndoSheet, VoteCard } from './VoteCard';
import { VOTE_MS } from '../online/undo';
import { ClockButton, PauseButton, PauseCard, Ring } from './TurnClock';
import { AnimalChooser, Chooser } from './Chooser';
import { useSize } from './size';
import { Settings } from './Settings';
import { CameraIcon, FoldIcon, PawIcon, InfoIcon, BackIcon, CheckIcon, MenuIcon, StoneArt, STONE_NAME, UndoIcon } from './icons';
import { Modal } from './Modal';
import { Finale } from './Finale';
import { Result } from './Result';
import { Points } from './Points';
import { Rules } from './Rules';
import { playCard, playLift, playPlace, playSettle, playTimeUp, playTurn, setEvening } from './sound';
import { loadBest, saveBest, saveSession, type Session } from './storage';
import type { Table } from './tableView';
import { whyNot } from './why';
import { STEPS } from './tutorial';

const NOBODY: number[] = [];
interface Props { start: Session; tutorial?: boolean; table?: Table; onMenu: () => void; onNew: () => void }

const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`;
const TOUCH_LIFT = 46; // Der gezogene Stein schwebt über dem Finger, damit man das Ziel sieht.
const NONE: Action[] = [];
const FINALE_INSETS: Insets = { top: 60, right: 0, bottom: 130 };

export function GameScreen({ start, tutorial = false, table, onMenu, onNew }: Props) {
  const [local, setLocal] = useState(start.base);
  const [actions, setActions] = useState(start.actions);
  const base = table?.room.game ?? local;
  const who = table?.room.me ?? 0;
  // Eigene Bauschritte liegen über dem gemeinsamen Stand, bis der Zug beendet ist.
  const { game, valid } = useMemo(() => {
    let g = base;
    // Wer gerade baut, zeigt den anderen schon den Zwischenstand.
    const other = base.draft ? base.players.findIndex((p, i) => p.building && i !== who) : -1;
    if (other >= 0) for (const a of base.draft!) g = apply(g, other, a) ?? g;
    const shared = g;
    for (const a of actions) { const n = apply(g, who, a); if (!n) return { game: shared, valid: false }; g = n; }
    return { game: g, valid: true };
  }, [base, actions, who]);
  useEffect(() => { if (!valid) setActions(NONE); }, [valid]);

  const [display, setDisplay] = useState<number | null>(null);
  const [market, setMarket] = useState<string | null>(null);
  const [handIndex, setHand] = useState(0);
  const [settling, setSettling] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [bubble, setBubble] = useState<{ text: string; x: number; y: number; id: number } | null>(null);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState<'menu' | 'rules' | 'points' | 'score' | 'leave' | 'settings' | 'animals' | 'photo' | 'undo' | null>(null);
  const [big, setBig] = useState<string | null>(null);
  // Weggeklappte Ablage: Die Insel ist frei, unten bleibt nur eine schmale Leiste.
  const [folded, setFolded] = useState(false);
  // In den großen Stufen gibt es Reiter und große Karten statt eines Hinweisfensters.
  const large = useSize() !== 'normal' && !tutorial;
  const swipe = useRef<{ x: number; y: number; dy: number } | null>(null);
  const [result, setResult] = useState(false);
  /** Ende der Partie: Rundflug über die Insel dieser Person, danach die Siegerehrung. */
  const [finale, setFinale] = useState<{ island: number } | null>(null);
  const wasOver = useRef(game.over);
  const [warned, setWarned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState<number | null>(null);
  // Beim Wechsel zu einer anderen Insel bleibt keine Karte offen.
  useEffect(() => { setReading(null); setSettling(null); }, [watching]);
  const [record, setRecord] = useState({ best: loadBest(), isNew: false });
  const [now, setNow] = useState(Date.now);
  const [insets, setInsets] = useState<Insets>({ top: 60, right: 0, bottom: 200 });
  const scene = useRef<BoardScene | null>(null);
  const root = useRef<HTMLElement>(null), topRef = useRef<HTMLDivElement>(null), bottomRef = useRef<HTMLDivElement>(null);
  const holding = useRef(false);
  const before = useRef<Action[] | null>(null);
  const dragFrom = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // Vor den Karten und Steinen, damit alles dieselbe Landschaft zeigt.
  setLand(base.land ?? 'wiese');
  const me = game.players[who];
  const points = useMemo(() => score(me), [me]);
  const coach = tutorial ? STEPS[step] : null;
  const allowed = (a: Action) => !coach || !!coach.allow?.(a, game);
  const say = (text: string) => setToast({ text, id: Date.now() });
  const shown = finale ? game.players[finale.island] : watching === null ? me : game.players[watching];
  const names = table?.room.names;
  const looks = table ? looksOf(table.room) : [];
  const myTake = canTake(game, who) && !game.over;
  // Wer nur Steine genommen hat, kann beim Bauen noch ein Tier nehmen.
  const [adopting, setAdopting] = useState(false);
  const canAdd = me.building && me.took === false && !coach && !game.over && openCards(me) < MAX_OPEN_CARDS && game.market.some((id) => canAdopt(me, id));
  useEffect(() => { if (!canAdd || watching !== null) setAdopting(false); }, [canAdd, watching]);
  const choosing = myTake || adopting;
  useEffect(() => { if (!adopting && me.building) setMarket(null); }, [adopting]);

  useEffect(() => { if (!tutorial && !table) saveSession(local.over ? null : { base: local, actions }); }, [local, actions, tutorial, table]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), Math.max(2800, toast.text.length * 48)); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 1300); return () => clearTimeout(t); }, [bubble]);
  useEffect(() => { if (!table) return; const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, [table]);
  // Auslagen können sich durch andere ändern.
  const offer = JSON.stringify(base.displays), cardsOut = base.market.join();
  useEffect(() => setDisplay(null), [offer]);
  useEffect(() => setMarket((m) => (m && cardsOut.split(',').includes(m) ? m : null)), [cardsOut]);
  // Wechselt die ganze Tierauslage, weil eine Runde lang niemand ein Tier wollte, wird das angesagt.
  const lastBase = useRef(base), swapped = useRef(false), unseenSwap = useRef(false);
  useLayoutEffect(() => {
    const old = lastBase.current;
    lastBase.current = base;
    swapped.current = old !== base && (old as OnlineGame).voted?.at === (base as OnlineGame).voted?.at && !old.over && base.round >= old.round && old.market.length > 0 && base.market.length > 0 && !base.market.some((id) => old.market.includes(id));
    if (swapped.current) unseenSwap.current = true;
  }, [base]);
  // Sind bei jemandem nur noch drei Steine Platz bis zum Ende, kann es die letzte Runde sein.
  const near = !tutorial && !base.ending && !game.over && Math.min(...base.players.map(freeCells)) <= END_AT_FREE_CELLS + 3;
  useEffect(() => {
    if (!myTake) return;
    if (table) { setWatching(null); say(`Du bist dran!${near ? ' Das könnte die letzte Runde sein.' : ''}${unseenSwap.current ? ' Es liegen neue Tiere aus.' : ''}`); unseenSwap.current = false; playTurn(); }
    else if (near) say('Das könnte dein letzter Zug sein.');
  }, [myTake, table !== undefined]);
  // Sobald das Ende feststeht, sagt das Spiel es allen an. Danach bleibt ein kleiner Hinweis stehen.
  const took = base.taker === 0 || who < base.taker;
  const ending = !base.ending || game.over || !table ? '' : myTake || (me.building && took) ? 'Dein letzter Zug!' : 'Letzte Runde!';
  const [banner, setBanner] = useState('');
  useEffect(() => {
    setBanner(ending);
    if (!ending) return;
    playTurn();
    const t = setTimeout(() => setBanner(''), 2600);
    return () => clearTimeout(t);
  }, [ending]);
  // Geht jemand, erfahren es alle anderen.
  const left = table?.room.game?.left ?? NOBODY, goneBefore = useRef(left);
  useEffect(() => {
    const gone = left.filter((i) => !goneBefore.current.includes(i)), back = goneBefore.current.filter((i) => !left.includes(i));
    goneBefore.current = left;
    if (gone.length) say(`${gone.map((i) => names?.[i]).join(' und ')} hat das Spiel verlassen.${game.over ? '' : ' Der Computer spielt weiter.'}`);
    else if (back.length && names?.[back[0]]) say(`${names[back[0]]} ist wieder da.`);
  }, [left.join()]);
  // Spielt jemand auf einem anderen Gerät weiter, erfahren es alle.
  const moved = table?.room.game?.moved, movedBefore = useRef(moved?.at);
  useEffect(() => {
    if (!moved || movedBefore.current === moved.at) return;
    movedBefore.current = moved.at;
    if (moved.who !== who) say(`${names?.[moved.who]} spielt jetzt auf einem anderen Gerät weiter.`);
  }, [moved?.at]);
  const live = table?.room.game?.mode === 'turns';
  const clock = table?.room.game?.clock, played = table?.room.game?.played;
  const pause = pausedBy(table?.room.game), paused = !!pause && !base.over;
  /** Zeit um: Der eigene Stand geht mit, den Rest lost der Server aus. */
  const expire = (mine: boolean) => {
    if (!table || busy) return;
    if (!mine) { void table.timeout([]).catch(() => {}); return; }
    setDrag(null); setHover(null); dragFrom.current = null;
    void online(table.timeout(valid ? actions : NONE), () => { setActions(NONE); setSettling(null); setReading(null); setBig(null); setDisplay(null); setMarket(null); });
  };
  const upAt = useRef(0);
  const mineEnds = clock?.ends[who] ?? null;
  useEffect(() => {
    // Hat der Server meinen Zug nach Ablauf beendet, sagt das Spiel Bescheid.
    if (mineEnds !== null) { upAt.current = mineEnds; return; }
    if (upAt.current && clock && serverNow() > upAt.current - 600 && !paused) { say('Die Zeit war um, der Rest wurde ausgelost.'); playTimeUp(); }
    upAt.current = 0;
  }, [mineEnds]);
  // Sobald man selbst etwas tun kann, ist die Ablage wieder da.
  useEffect(() => setFolded(false), [myTake, me.building]);
  const active = game.over ? -1 : canTake(game, game.taker) ? game.taker : game.players.findIndex((p) => p.building);
  // Nacheinander: automatisch der Person zusehen, die dran ist.
  useEffect(() => { if (live) setWatching(active >= 0 && active !== who ? active : null); }, [live, active, who]);
  useEffect(() => { if (live && me.building) table!.draft(actions); }, [actions]);
  // Ansagen, was die anderen genommen haben.
  const seen = useRef(base);
  useEffect(() => {
    const old = seen.current;
    seen.current = base;
    if (!names || old === base) return;
    const news = swapped.current ? 'Eine Runde lang wollte niemand ein Tier: Es liegen neue Tiere aus.' : '';
    const i = base.players.findIndex((p, k) => k !== who && p.building && !old.players[k]?.building);
    // Nachträglich ein Tier genommen, während weitergebaut wird.
    const late = base.players.findIndex((p, k) => k !== who && p.building && p.took && old.players[k]?.building && !old.players[k].took), extra = late < 0 ? undefined : base.players[late].cards.find((c) => !old.players[late].cards.some((o) => o.id === c.id));
    if (extra) { say(`${names[late]} nimmt noch das Tier ${animal(extra.id).name}.`); return; }
    if (i < 0) { if (news && !myTake) { say(news); unseenSwap.current = false; } return; }
    const animalId = base.players[i].cards.find((c) => !old.players[i].cards.some((o) => o.id === c.id))?.id;
    // Nebeneinander baut man gerade selbst, da zählt nur, welches Tier weg ist.
    if (!live) { if (animalId) say(`${names[i]} nimmt das Tier ${animal(animalId).name}.`); return; }
    say(`${names[i]} nimmt ${base.players[i].hand.map((s) => STONE_NAME[s]).join(', ')}${animalId ? ` und das Tier ${animal(animalId).name}` : ''}.${news && ` ${news}`}`);
  }, [base]);
  // Zug zurücknehmen: Alle stimmen ab, danach sagt das Spiel das Ergebnis an.
  const vote = table?.room.game?.vote, voted = table?.room.game?.voted, votedBefore = useRef(voted?.at);
  const canUndo = !!table?.undo && !game.over && !!table.room.game?.steps?.some((s) => s.who === who);
  useEffect(() => {
    if (!voted || votedBefore.current === voted.at) return;
    votedBefore.current = voted.at;
    say(voted.who === who ? (voted.ok ? 'Erlaubt! Du kannst es noch einmal machen.' : 'Leider nicht erlaubt. Das Spiel geht weiter.')
      : voted.ok ? `Der Zug von ${names![voted.who]} wird zurückgenommen.` : `Der Zug von ${names![voted.who]} bleibt, wie er ist.`);
  }, [voted?.at]);
  useEffect(() => {
    if (!vote) return;
    setOpen(null); setBig(null);
    if (vote.who !== who) playTurn();
    // Stimmt lange niemand ab, geht es ohne Änderung weiter.
    const t = setTimeout(() => void table!.vote!(false).catch(() => {}), VOTE_MS + 1500);
    return () => clearTimeout(t);
  }, [vote?.at]);
  // Am Ende erst die Abendstimmung zeigen, dann die Auswertung.
  useEffect(() => {
    if (!game.over) { setResult(false); setFinale(null); wasOver.current = false; return; }
    const { total } = score(game.players[who]), best = loadBest();
    if (total > best) saveBest(total);
    rememberIsland(game, who, names, looks, table?.bots || table?.room.names.every((_, i) => i === who || !!table.room.bots[i]));
    void sync().catch(() => {});
    setRecord({ best: Math.max(total, best), isNew: total > best });
    setWatching(null);
    // Wer eine schon beendete Partie öffnet, sieht gleich die Auswertung.
    const t = setTimeout(() => (wasOver.current ? setResult(true) : setFinale({ island: who })), wasOver.current ? 600 : 2200);
    return () => clearTimeout(t);
  }, [game.over]);

  // Die Insel sitzt in der Fläche, die Kopfzeile und Ablage frei lassen.
  useLayoutEffect(() => {
    const measure = () => {
      // Während ein Stein gezogen wird, bleibt die Insel ganz ruhig.
      if (holding.current) return;
      const r = root.current!.getBoundingClientRect(), t = topRef.current!.getBoundingClientRect(), b = bottomRef.current!.getBoundingClientRect();
      const beside = b.left > r.width * 0.45;
      const next = { top: Math.round(t.bottom - r.top), right: beside ? Math.round(r.right - b.left) : 0, bottom: beside ? 16 : Math.round(r.bottom - b.top) };
      setInsets((old) => (old.top === next.top && old.right === next.right && old.bottom === next.bottom ? old : next));
    };
    const o = new ResizeObserver(measure);
    [root, topRef, bottomRef].forEach((e) => o.observe(e.current!));
    measure();
    return () => o.disconnect();
  }, []);

  // Beim Zuschauen hört man leise mit, was gesetzt wird.
  const placed = shown.cells.reduce((n, c) => n + c.stack.length, 0), settled = shown.cards.reduce((n, c) => n + c.placed, 0);
  const heard = useRef({ watching, placed, settled });
  useEffect(() => {
    const old = heard.current;
    heard.current = { watching, placed, settled };
    if (watching === null || old.watching !== watching || finale) return;
    if (settled > old.settled) playSettle(); else if (placed > old.placed) playPlace(0.4);
  }, [watching, placed, settled]);

  // Die vollste Insel bestimmt die Tageszeit, für alle gleich: So sieht jede Person, wie nah das Ende ist.
  const free = Math.min(...game.players.map(freeCells));
  const time = game.over ? 1 : 1 - Math.max(0, free - END_AT_FREE_CELLS) / (shown.cells.length - END_AT_FREE_CELLS);
  useEffect(() => setEvening(time), [time]);

  async function online(work: Promise<void>, after: () => void) {
    setBusy(true);
    try { await work; after(); } catch (e) { say(e instanceof Error ? e.message : 'Das hat nicht geklappt.'); } finally { setBusy(false); }
  }

  function act(a: Action): boolean {
    if (busy) return false;
    if (!allowed(a)) { say('Im Tutorial geht es gerade mit dem beschriebenen Schritt weiter.'); return false; }
    if (a.type === 'take' && (table || a.card)) playCard();
    const clear = () => { setSettling(null); setReading(null); setHover(null); setWarned(false); };
    if (table && a.type === 'take') { void online(table.take(a.display, a.card), () => { clear(); setDisplay(null); setMarket(null); setHand(0); }); return true; }
    const next = apply(game, who, a);
    if (!next) return false;
    if (table && a.type === 'finish') { void online(table.finish(actions), () => { clear(); setActions(NONE); }); return true; }
    if (a.type === 'place' || a.type === 'settle') {
      setActions([...actions, a]);
      const gain = score(next.players[who]).total - points.total, p = scene.current?.project(a.cell, true);
      if (gain && p) setBubble({ text: signed(gain), x: p.x, y: p.y, id: Date.now() });
      if (a.type === 'settle') { playSettle(); say(`${animal(a.card).name} ist eingezogen.`); } else playPlace();
    } else { setLocal(next); setActions(NONE); }
    clear();
    if (a.type === 'place') setHand(Math.min(a.hand, Math.max(0, next.players[who].hand.length - 1)));
    if (a.type === 'take') { setDisplay(null); setMarket(null); setHand(0); }
    if (coach) setStep(step + 1);
    return true;
  }

  const adoptNow = (id: string) => {
    if (busy) return;
    playCard();
    // Wurde der Platz erst in diesem Zug frei, sind die gesetzten Steine danach fest.
    const next = adoptLate(base, who, id, actions), fixed = !apply(base, who, { type: 'adopt', card: id });
    if (!next) return;
    const done = () => { if (fixed) { setActions(NONE); setHand(0); } setAdopting(false); setMarket(null); say(`${animal(id).name} gehört jetzt dir.`); };
    if (table) void online(table.adopt(id, actions), done); else { setLocal(next); done(); }
  };

  const undo = () => { playLift(); setActions(actions.slice(0, -1)); setSettling(null); setReading(null); setHand(0); setHover(null); setToast(null); setWarned(false); };

  const stone = me.hand[handIndex];
  const spots = useMemo(() => Object.fromEntries(me.cards.filter((c) => me.building && !isComplete(c)).map((c) => [c.id, habitats(me.cells, animal(c.id))])), [me]);
  const targets = watching !== null || busy || adopting ? [] : settling ? spots[settling] ?? []
    : me.building && stone ? me.cells.map((_, i) => i).filter((i) => {
      const a: Action = { type: 'place', hand: handIndex, cell: i };
      return apply(game, who, a) && allowed(a);
    }) : [];
  // Alles, was in diesem Zug gesetzt wurde, lässt sich wieder aufnehmen.
  const revisable = me.building && !coach && !busy && watching === null && !settling && !adopting;
  const lifts = useMemo(() => {
    const out = new Map<number, NonNullable<ReturnType<typeof withoutStep>>>();
    if (valid) for (const a of actions) {
      if (a.type !== 'place' && a.type !== 'settle') continue;
      const r = withoutStep(base, who, actions, lastStepOn(actions, a.cell));
      if (r) out.set(a.cell, r);
    }
    return out;
  }, [base, actions, who, valid]);
  const loose = revisable ? [...lifts].filter(([, r]) => r.hand >= 0).map(([c]) => c) : [];
  const movable = loose.filter((c) => !targets.includes(c));
  const lift = (cell: number): boolean => {
    const r = revisable ? lifts.get(cell) : undefined;
    if (!r) return false;
    playLift();
    setActions(r.actions);
    if (r.hand >= 0) setHand(r.hand);
    setReading(null); setBubble(null); setToast(null); setWarned(false);
    return true;
  };
  const canPreview = hover !== null && !settling && targets.includes(hover);
  const preview = useMemo(() => {
    const next = canPreview ? apply(game, who, { type: 'place', hand: handIndex, cell: hover }) : null;
    const p = next && scene.current?.project(hover!, true);
    return next && p ? { text: signed(score(next.players[who]).total - points.total), ...p } : null;
  }, [canPreview, hover, handIndex, game, points, who]);

  const following = watching !== null && !!names && !!live && watching === active;
  const foldable = !game.over && !coach && (watching === null || following);
  const fold = (to: boolean) => {
    if (!foldable) return;
    setFolded(to);
    if (to) setReading(null);
  };
  /** Ablage nach unten wischen klappt sie weg, nach oben holt sie zurück. Steine behalten ihr eigenes Ziehen. */
  const swipes = {
    onPointerDown: (e: RPointerEvent) => { swipe.current = !foldable || (e.target as Element).closest('.piece') ? null : { x: e.clientX, y: e.clientY, dy: 0 }; },
    onPointerMove: (e: RPointerEvent) => {
      const w = swipe.current;
      if (!w) return;
      const dy = e.clientY - w.y;
      if (!w.dy && (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(e.clientX - w.x) * 1.4)) return;
      w.dy = dy;
      bottomRef.current!.style.transform = `translateY(${folded ? Math.max(-24, Math.min(0, dy)) : Math.max(0, dy)}px)`;
    },
    onPointerUp: () => {
      const dy = swipe.current?.dy ?? 0;
      swipe.current = null;
      bottomRef.current!.style.transform = '';
      if (dy > 45) fold(true); else if (dy < -14) fold(false);
    },
    onPointerCancel: () => { swipe.current = null; bottomRef.current!.style.transform = ''; },
  };
  const island = finale?.island ?? watching ?? who;
  const around = useMemo(() => (names && names.length > 1 ? { islands: game.players.map((p) => p.cells), names, at: island } : null), [game, names, island]);
  /** Tierkarten der Person, deren Insel gerade zu sehen ist. */
  const paw = watching !== null && names && <button type="button" className="paw" aria-label={`Tiere von ${names[watching]} ansehen`} onClick={() => setOpen('animals')}><PawIcon />Tiere</button>;
  const grip = foldable && <button type="button" className={`grip${folded ? ' up' : ''}`} aria-expanded={!folded} aria-label={folded ? 'Steine und Tiere zeigen' : 'Steine und Tiere wegklappen'} onClick={() => fold(!folded)}><FoldIcon /></button>;

  const tap = (cell: number) => {
    // Beim Wählen und Zuschauen macht ein Tipp auf die Insel sie frei; beim Bauen gilt das nur neben den Feldern.
    if (watching !== null || (!me.building && !settling)) return fold(!folded);
    if (cell < 0) {
      if (adopting) setAdopting(false); else if (settling || reading) { setSettling(null); setReading(null); } else fold(!folded);
      return;
    }
    if (adopting) { setAdopting(false); return; }
    if (settling) { if (!act({ type: 'settle', card: settling, cell })) setSettling(null); return; }
    if (!me.building || busy) return;
    if (!targets.includes(cell) && lift(cell)) return;
    if (!stone) { if (lastStepOn(actions, cell) >= 0) say('Hier braucht ein Tier diesen Stein. Tippe zuerst auf das Tier.'); return; }
    if (!act({ type: 'place', hand: handIndex, cell }) && !coach && !busy) say(whyNot(me.cells[cell], stone));
  };
  /** Loslassen setzt nur diesen Stein und nimmt nie einen anderen hoch. */
  const drop = (cell: number) => {
    if (watching !== null || busy || !stone) return;
    if (!act({ type: 'place', hand: handIndex, cell }) && !coach) say(whyNot(me.cells[cell], stone));
  };

  const finish = () => {
    const waiting = Object.entries(spots).find(([, s]) => s.length);
    if (waiting && !warned && !coach) { setWarned(true); return say(`${animal(waiting[0]).name} kann noch einziehen. Tippe nochmal, um trotzdem zu beenden.`); }
    act({ type: 'finish' });
  };

  const dragPoint = (e: { clientX: number; clientY: number; pointerType: string }) => ({ x: e.clientX, y: e.clientY - (e.pointerType === 'mouse' ? 0 : TOUCH_LIFT) });
  const stoneHandlers = (i: number) => ({
    onPointerDown: (e: RPointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setHand(i); setSettling(null);
      dragFrom.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: RPointerEvent) => {
      const d = dragFrom.current;
      if (!d) return;
      d.moved ||= Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8;
      if (!d.moved) return;
      const p = dragPoint(e);
      setDrag(p);
      setHover(scene.current?.pick(p.x, p.y) ?? null);
    },
    onPointerUp: (e: RPointerEvent) => {
      const moved = dragFrom.current?.moved;
      dragFrom.current = null;
      setDrag(null); setHover(null);
      if (!moved) return;
      const p = dragPoint(e), over = document.elementFromPoint(p.x, p.y);
      const cell = over?.closest('.dock') ? null : scene.current?.pick(p.x, p.y) ?? null;
      if (cell !== null) drop(cell);
    },
    onPointerCancel: () => { dragFrom.current = null; setDrag(null); setHover(null); },
    onClick: () => { setHand(i); setSettling(null); setReading(null); },
  });

  const grab = {
    onGrab: (cell: number) => { holding.current = true; before.current = actions; lift(cell); },
    onDrag: (e: PointerEvent) => {
      const p = dragPoint(e);
      setDrag(p);
      setHover(scene.current?.pick(p.x, p.y) ?? null);
    },
    onDrop: (e: PointerEvent | null) => {
      const p = e && dragPoint(e), cell = p ? scene.current?.pick(p.x, p.y) ?? null : null;
      holding.current = false;
      setDrag(null); setHover(null);
      // Kein erlaubtes Ziel: Der Stein kehrt an seinen Platz zurück.
      if (cell === null || !targets.includes(cell) || !act({ type: 'place', hand: handIndex, cell })) setActions(before.current ?? actions);
      before.current = null;
    },
  };

  const full = openCards(me) >= MAX_OPEN_CARDS;
  const mine = me.cards.filter((c) => !isComplete(c));
  const card = settling ?? reading ?? (choosing ? market : null);
  const held = card ? me.cards.find((c) => c.id === card) : undefined;
  const pressMine = (id: string) => {
    if (spots[id]?.length) { setReading(null); setSettling(settling === id ? null : id); }
    else if (large) { setSettling(null); setBig(id); }
    else { setSettling(null); setReading(reading === id ? null : id); }
  };
  const pressMarket = (id: string) => {
    if (large) {
      if (!choosing) setBig(id);
      else if (!canAdopt(me, id)) say(full ? 'Du hast schon vier offene Tiere.' : 'Dieses Tier hast du schon.');
      else { if (market !== id) playCard(); setMarket(market === id ? null : id); }
      return;
    }
    if (!choosing || !canAdopt(me, id)) { setReading(reading === id ? null : id); return; }
    setReading(null); if (market !== id) playCard(); setMarket(market === id ? null : id);
  };
  // Auf wen wird gewartet? Am Rundenanfang müssen manchmal erst andere fertig bauen.
  const waitingFor = active;
  const stalled = !!table && !clock && !game.over && waitingFor >= 0 && waitingFor !== who && now - table.room.changed > NUDGE_MS;
  const home = <button type="button" onClick={onMenu}>Hauptmenü</button>;

  return (
    <EnlargeCard.Provider value={setBig}><main className={`game${finale ? ' finale-on' : ''}`} ref={root}>
      <BoardView cells={shown.cells} island={island} around={around} onVisit={(i) => (finale || holding.current ? undefined : setWatching(i === who ? null : i))} time={time} insets={finale ? FINALE_INSETS : insets} highlights={targets} settling={!!settling} sceneRef={scene} onTap={tap} onHover={setHover} movable={movable} loose={loose} building={me.building && watching === null} grab={grab}
        ghost={canPreview ? { cell: hover, stone } : null} />

      <div className="head" ref={topRef}>
        <div className="bar">
          {!names && <button type="button" className="points" aria-label={`${points.total} Punkte, Aufschlüsselung zeigen`} onClick={() => setOpen('score')}><strong key={points.total}>{points.total}</strong><span>{points.total === 1 ? 'Punkt' : 'Punkte'}</span></button>}
          {names && <div className="seats">{names.map((n, i) => i === who ? <button type="button" key={i} aria-pressed={watching === null} className={`seat own${watching === null ? ' selected' : ''}${active === who ? ' active' : ''}`}
            aria-label={watching === null ? `Du, ${points.total} Punkte, Aufschlüsselung zeigen` : 'Zurück zu deiner Insel'} onClick={() => (watching === null ? setOpen('score') : setWatching(null))}>{clock && <Ring clock={clock} who={i} />}<img src={animalImage(looks[i])} alt="" /><span>Du</span>{played && <PlayedTime played={played} who={i} />}<b key={points.total}>{points.total}</b></button>
            : <button type="button" key={i} aria-pressed={watching === i} className={`seat${watching === i ? ' selected' : ''}${!game.over && (game.players[i].building || waitingFor === i) ? ' active' : ''}${left.includes(i) ? ' gone' : ''}`}
            aria-label={watching === i ? `${n}, ${score(game.players[i]).total} Punkte, Aufschlüsselung zeigen` : `Insel von ${n} ansehen`} onClick={() => (watching === i ? setOpen('score') : setWatching(i))}>{clock && <Ring clock={clock} who={i} />}<img src={animalImage(looks[i])} alt="" /><span>{n}</span>{played && <PlayedTime played={played} who={i} />}<b>{score(game.players[i]).total}</b></button>)}</div>}
          <button type="button" className="round" aria-label="Menü" onClick={() => setOpen('menu')}><MenuIcon /></button>
        </div>
        {clock && !game.over && <ClockButton clock={clock} who={who} active={active} names={names!} onExpire={expire} onPause={() => void online(table!.pause(true), () => {})} />}
        {table && !table.bots && !clock && !game.over && <PauseButton busy={busy} onPause={() => void online(table.pause(true), () => {})} />}
        {!coach && <button type="button" className="round info" aria-label="So gibt es Punkte" onClick={() => setOpen('points')}><InfoIcon /></button>}
        {ending && <p className="last-round">{ending.replace('!', '')}</p>}
        {coach && <div className="coach" role="status"><p>{coach.text}</p>
          {coach.button && <button type="button" className="primary" onClick={() => (step === STEPS.length - 1 ? onNew() : setStep(step + 1))}>{coach.button}</button>}
          <small>Schritt {step + 1} von {STEPS.length}</small></div>}
      </div>

      {(preview ?? bubble) && <div className="bubble" key={preview ? 'preview' : bubble!.id} style={{ left: (preview ?? bubble!).x, top: (preview ?? bubble!).y }}>{(preview ?? bubble!).text}</div>}

      <div className="dock"><div className="notes">
        {toast && <div className="toast" key={toast.id} role="status">{toast.text}</div>}
        {settling && watching === null && !toast && <div className="toast settle" role="status">Tippe auf ein orange markiertes Feld.</div>}
        {card && !large && !settling && !folded && (watching === null || live) && !toast && <CardPopup card={animal(card)} placed={(watching === null ? held : shown.cards.find((c) => c.id === card))?.placed} onTap={() => (me.building || !foldable ? setReading(null) : fold(true))} onClose={() => { setSettling(null); setReading(null); setMarket(null); }}
          note={reading && !held && full ? 'Du hast schon vier offene Tiere.' : reading && held && game.market.includes(reading) && myTake && !isComplete(held) ? 'Dieses Tier hast du schon.' : null} />}
        </div><div className="base" ref={bottomRef} {...swipes}>
        {folded && me.building && watching === null && mine.length > 0 && <button type="button" className="peek" onClick={() => fold(false)}><FoldIcon />Deine Tiere</button>}
        {(mine.length > 0 || canAdd) && !adopting && watching === null && !game.over && !folded && (!large || me.building) && <div className="mine" aria-label="Deine Tiere">{mine.map((c) => <AnimalButton key={c.id} card={animal(c.id)} placed={c.placed} ready={!!spots[c.id]?.length} selected={card === c.id} onClick={() => pressMine(c.id)} />)}
          {canAdd && <button type="button" className="add-animal" disabled={busy} onClick={() => { setSettling(null); setReading(null); setAdopting(true); }}><b aria-hidden="true">+</b>Tier nehmen</button>}</div>}

        {following ? <section className="shelf">{grip}{paw}
          <div className="follow"><button type="button" className="round" aria-label="Zurück zu deiner Insel" onClick={() => setWatching(null)}><BackIcon /></button>
            <p><b>{names![active]}</b> {shown.building ? (shown.hand.length ? 'setzt noch' : 'ist gleich fertig') : 'wählt gerade …'}</p>
            {shown.hand.map((s, i) => <StoneArt key={i} stone={s} />)}{table?.skip && <button type="button" className="skip-bots" onClick={table.skip}>Überspringen</button>}
            {canUndo && <button type="button" className="skip-bots" onClick={() => setOpen('undo')}>Meinen Zug zurücknehmen</button>}</div>
          {!folded && !shown.building && large && <Chooser displays={game.displays} market={game.market} mine={mine} active={false} busy={busy} display={null} card={null} canTakeAnimal={() => true} room={false} onDisplay={() => {}} onCard={setBig} onEnlarge={setBig} onTake={() => {}} />}
          {!folded && !shown.building && !large && <><div className="displays idle">{game.displays.map((d, i) => <div key={i} className="display">{d.map((s, j) => <StoneArt key={j} stone={s} />)}</div>)}</div>
            <div className="market">{game.market.map((id) => <AnimalButton key={id} card={animal(id)} selected={reading === id} onClick={() => setReading(reading === id ? null : id)} />)}</div></>}
          {!folded && shown.building && shown.cards.some((c) => !isComplete(c)) && <div className="mine">{shown.cards.filter((c) => !isComplete(c)).map((c) => <AnimalButton key={c.id} card={animal(c.id)} placed={c.placed} selected={reading === c.id} onClick={() => (large ? setBig(c.id) : setReading(reading === c.id ? null : c.id))} />)}</div>}
          {stalled && <button type="button" disabled={busy} onClick={() => void online(table!.nudge(), () => {})}>Computer ziehen lassen</button>}
        </section>
        : watching !== null && names ? <section className="shelf line">{paw}<button type="button" className="round" aria-label="Zurück zu deiner Insel" onClick={() => setWatching(null)}><BackIcon /></button>
          <p>Insel von <b>{names[watching]}</b>, {score(shown).total} Punkte</p></section>
        : game.over ? <section className="shelf line"><button type="button" className="primary wide" onClick={() => setResult(true)}>Auswertung zeigen</button>{hasWebGL && <button type="button" className="round" aria-label="Bild der Insel speichern" onClick={() => setOpen('photo')}><CameraIcon /></button>}</section>
        : me.building && adopting ? <section className="shelf adopt">
          <div className="follow"><button type="button" className="round" aria-label="Zurück zum Bauen" onClick={() => setAdopting(false)}><BackIcon /></button><p><b>Noch ein Tier nehmen</b></p></div>
          {large ? <AnimalChooser ids={game.market} card={market} canTakeAnimal={(id) => canAdopt(me, id)} onCard={pressMarket} />
            : <div className="market" aria-label="Tierkarten zur Auswahl">{game.market.map((id) => <AnimalButton key={id} card={animal(id)} selected={market === id || reading === id} dim={!canAdopt(me, id)} onClick={() => pressMarket(id)} />)}</div>}
          <button type="button" className="primary wide" disabled={!market || busy} onClick={() => adoptNow(market!)}>{market ? `${animal(market).name} nehmen` : 'Wähle ein Tier'}</button></section>
        : me.building ? <section className="shelf line">
          <button type="button" className="round undo" aria-label="Rückgängig" onClick={() => (actions.length ? undo() : setOpen('undo'))} disabled={(!actions.length && !canUndo) || busy || !!coach}><UndoIcon /></button>
          {me.hand.length ? <>{me.hand.map((s, i) => <button type="button" key={i} className={`piece${i === handIndex && !settling ? ' selected' : ''}`} aria-label={STONE_NAME[s]}
            aria-pressed={i === handIndex} data-stone={s} {...stoneHandlers(i)}><StoneArt stone={s} /><span>{STONE_NAME[s]}</span></button>)}
            <button type="button" className="round ok" aria-label="Zug beenden" disabled><CheckIcon /></button></>
          : <div className="done"><button type="button" className="primary wide" onClick={finish} disabled={busy}>Zug beenden</button>
            {!coach && <small>Tippe auf einen neuen Stein, um ihn zu verschieben.</small>}</div>}</section>
        : folded ? <button type="button" className={`peek${myTake ? ' turn' : ''}`} onClick={() => fold(false)}><FoldIcon />
          {myTake ? <span>{display !== null || market ? 'Weiter auswählen' : 'Steine und Tiere wählen'}{market && <small>{animal(market).name} ist vorgemerkt</small>}</span>
            : <span>Steine und Tiere ansehen{names && waitingFor >= 0 && waitingFor !== who && <small>{names[waitingFor]} {game.players[waitingFor].building ? 'baut noch' : 'wählt gerade'}</small>}</span>}</button>
        : <section className="shelf">{grip}
          {!myTake && names && <p className="wait">{waitingFor === who || waitingFor < 0 ? 'Einen Moment …' : `${names[waitingFor]} ${game.players[waitingFor].building ? 'baut noch' : 'wählt gerade'} …`}
            {stalled && <button type="button" disabled={busy} onClick={() => void online(table!.nudge(), () => {})}>Computer ziehen lassen</button>}</p>}
          {large ? <Chooser displays={game.displays} market={game.market} mine={mine} active={myTake} busy={busy} display={display} card={market} canTakeAnimal={(id) => canAdopt(me, id)} room={!full} onDisplay={(i) => setDisplay(display === i ? null : i)} onCard={pressMarket} onEnlarge={setBig} onTake={() => act({ type: 'take', display: display!, card: market })} /> : <>
          <div className={`displays${myTake ? '' : ' idle'}`}>{game.displays.map((d, i) => <button type="button" key={i} disabled={!d.length || !myTake || busy} aria-pressed={display === i} aria-label={d.map((s) => STONE_NAME[s]).join(', ')}
            className={`display${display === i ? ' selected' : ''}${coach?.take?.display === i && display !== i ? ' hint' : ''}`} onClick={() => setDisplay(display === i ? null : i)}>
            {d.map((s, j) => <StoneArt key={j} stone={s} />)}</button>)}</div>
          {!game.market.length && <p className="wait">Alle Tiere sind vergeben.</p>}
          <div className="market" aria-label="Tierkarten zur Auswahl">{game.market.map((id) => <AnimalButton key={id} card={animal(id)} selected={(myTake && market === id) || reading === id} dim={!myTake || !canAdopt(me, id)} hint={coach?.take?.card === id && market !== id} onClick={() => pressMarket(id)} />)}</div>
          {myTake && <button type="button" className="primary wide" disabled={display === null || busy} onClick={() => act({ type: 'take', display: display!, card: market })}>
            {display === null ? 'Wähle drei Steine' : market ? `Steine und ${animal(market).name} nehmen` : 'Nur die Steine nehmen'}</button>}</>}
        </section>}
      </div></div>

      {banner && <div className="banner" key={banner} role="status"><strong>{banner}</strong><span>{banner === 'Letzte Runde!' ? (took ? 'Du bist fertig, die anderen spielen noch zu Ende.' : 'Danach ist die Partie vorbei. Du bist noch einmal dran.') : 'Danach bist du fertig.'}</span></div>}
      {drag && stone && !canPreview && <div className="dragged" style={{ transform: `translate(${drag.x}px, ${drag.y}px)` }}><StoneArt stone={stone} /></div>}
      {vote && <VoteCard game={table!.room.game!} names={names!} who={who} busy={busy} onVote={(yes) => void online(table!.vote!(yes), () => {})} />}
      {open === 'undo' && table?.undo && <UndoSheet game={table.room.game!} names={names!} who={who} busy={busy} onAsk={(to) => void online(table.undo!(to), () => setOpen(null))} onClose={() => setOpen(null)} />}
      {paused && !vote && open === null && <PauseCard by={pause!.by} who={who} names={names!} busy={busy} onResume={() => void online(table!.pause(false), () => {})} onMenu={() => setOpen('menu')} />}
      {open === 'menu' && <Modal title="Pause" onClose={() => setOpen(null)}><div className="actions">
        <button type="button" className="primary" onClick={() => setOpen(null)}>Weiterspielen</button>
        {hasWebGL && !tutorial && <button type="button" onClick={() => setOpen('photo')}>Bild der Insel</button>}
        {canUndo && <button type="button" onClick={() => setOpen('undo')}>Zug zurücknehmen</button>}
        <button type="button" onClick={() => setOpen('rules')}>Regeln</button>
        <button type="button" onClick={() => setOpen('settings')}>Einstellungen</button>
        {home}
        {(!table || table.bots) && !tutorial && <button type="button" onClick={onNew}>Neue Partie</button>}{table && !table.bots && <button type="button" onClick={() => setOpen('leave')}>Spiel verlassen</button>}</div></Modal>}
      {open === 'leave' && table && <LeaveSheet room={table.room} onQuit={table.quit} onClose={() => setOpen(null)} />}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} />}
      {open === 'photo' && <PhotoSheet players={game.players} names={names} looks={looks} who={who} start={watching ?? who} date={new Date()} onClose={() => setOpen(null)} />}
      {open === 'animals' && names && <TableAnimals players={game.players} names={names} looks={looks} who={who} start={watching ?? who} onClose={() => setOpen(null)} />}
      {big && <BigCard card={animal(big)} placed={open === 'animals' ? undefined : shown.cards.find((c) => c.id === big)?.placed} onClose={() => setBig(null)} />}
      {open === 'points' && <Points onClose={() => setOpen(null)} />}
      {open === 'rules' && <Rules onClose={() => setOpen(null)} />}
      {open === 'score' && <ScoreSheet players={game.players} names={names} looks={looks} who={who} at={watching ?? who} onPick={(i) => setWatching(i === who ? null : i)} onClose={() => setOpen(null)} />}
      {game.over && finale && <Finale players={game.players} names={names} looks={looks} me={who} sceneRef={scene} onIsland={(island) => setFinale({ island })} onDone={() => { setFinale(null); setResult(true); }} />}
      {game.over && result && <Result played={played?.ms} onFinale={() => { setResult(false); setFinale({ island: who }); }} looks={looks} scores={game.players.map(score)} places={placesOf(game.players)} me={who} names={names} best={record.best} isRecord={record.isNew}
        host={table && names![hostOf(table.room)]} onAgain={!table ? onNew : who === hostOf(table.room) ? () => void online(table.again(), () => setResult(false)) : undefined} onPhoto={hasWebGL ? () => setOpen('photo') : undefined} onLook={() => setResult(false)} onMenu={onMenu} />}
    </main></EnlargeCard.Provider>
  );
}
