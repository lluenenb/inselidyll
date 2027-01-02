import { countPlayed, newPlayed } from './played';
import { askVote, dropVote, remember, tally, VOTE_MS } from './undo';
import { adoptLate, apply, canTake, newGame, type Action, type Game } from '../engine/game';
import { botFinish, botTurn, randomTurn } from '../engine/bot';
import { ABANDONED_MS, newClock, OTHERS_WAIT_MS, pauseClock, refillClock, resumeClock, runClock, validSeconds } from './clock';
import { levelTurn } from '../engine/levels';
import { botDue, botId, botNumber, botsOf, CAST, isLevel, levelOf } from './bots';
import { LANDS } from '../engine/landscape';
import { pausedBy, cleanCode, hostOf as leader, peopleOf, CODE_LENGTH, CODE_LETTERS, freeLook, looksOf, LOOKS, MAX_PLAYERS, NUDGE_MS, type OnlineGame, type Request, type RoomView, type Status } from './protocol';

export interface Room { code: string; version: number; status: Status; names: string[]; looks: string[]; members: string[]; game: OnlineGame | null; changed: number }
export interface Store {
  load(code: string): Promise<Room | null>;
  /** false, wenn der Code schon vergeben ist. */
  insert(room: Room): Promise<boolean>;
  /** false, wenn inzwischen jemand anderes gespeichert hat. */
  save(room: Room, expected: number): Promise<boolean>;
  remove(code: string): Promise<void>;
  recentRooms(uid: string): Promise<number>;
}

/** Fehler mit einer Meldung, die man den Spielenden zeigen kann. */
export class PlayError extends Error {}
const fail = (message: string): never => { throw new PlayError(message); };

/** Entfernt alles Verdeckte. */
export const publicGame = (g: OnlineGame | null): OnlineGame | null => g && { ...g, bag: [], deck: [] };
const hostOf = (r: Room) => leader({ ...r, bots: botsOf(r.members) });
const view = (r: Room, uid: string, now: number): RoomView => ({
  code: r.code, version: r.version, status: r.status, names: r.names, looks: looksOf(r), bots: botsOf(r.members), game: publicGame(r.game), me: r.members.indexOf(uid), changed: r.changed, now,
});

const randomInt = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 16) : '') || fail('Bitte gib einen Namen ein.');
const play = (g: Game, who: number, actions: Action[]): OnlineGame => actions.reduce<OnlineGame>((s, a) => apply(s, who, a) ?? fail('Dieser Zug ist nicht erlaubt.'), g);

/** Zieht für alle, die gegangen sind, bis jemand anderes an der Reihe ist. */
function playForLeft(r: Room, now: number): Room {
  const left = r.game?.left ?? [];
  if (r.status !== 'playing' || !left.length || pausedBy(r.game) || r.game!.vote) return r;
  let g = r.game!;
  for (let i = 0; i < 12 && !g.over; i++) {
    const building = left.find((p) => g.players[p].building), who = building ?? (left.includes(g.taker) && canTake(g, g.taker) ? g.taker : -1);
    if (who < 0) break;
    if (building !== undefined) delete g.draft;
    g = remember(g, play(g, who, building !== undefined ? botFinish(g, who) : botTurn(g, who)!), who, true);
  }
  if (g === r.game) return r;
  if (g.clock) g.clock = runClock(g, g.clock, now);
  return { ...r, game: g, status: g.over ? 'over' : 'playing' };
}

/** Zug eines Computergegners, den ein Handy ausgerechnet hat, wenn er erlaubt ist. */
const sentMoves = (g: Game, who: number, actions: unknown): Action[] | null => (Array.isArray(actions) && actions.length <= 40 && actions[0]?.type === 'take' && actions.at(-1)?.type === 'finish'
  && actions.reduce<Game | null>((s, a) => s && apply(s, who, a), g) ? actions : null);
/** Auf dem Server hat ein Computergegner nur wenig Zeit zum Vorausdenken. */
const BOT_MS = 400;
const botMoves = (g: OnlineGame, who: number) => levelTurn(g, who, g.bots![who]!, () => randomInt(2 ** 31) / 2 ** 31, BOT_MS);

/** Vor dem Start: Computergegner dazuholen, umstellen oder wegschicken. */
function seatBot(r: Room, seat: number | null, level: unknown): Room {
  if (level !== null && !isLevel(level)) fail('Diese Stufe gibt es nicht.');
  if (seat === null) {
    if (r.members.length >= MAX_PLAYERS) fail('Der Raum ist voll.');
    const looks = looksOf(r), free = CAST.filter(([l, n]) => !looks.includes(l) && !r.names.includes(n)), [look, name] = free[randomInt(free.length)];
    const n = Math.max(0, ...r.members.filter(levelOf).map(botNumber)) + 1;
    return { ...r, names: [...r.names, name], looks: [...looks, look], members: [...r.members, botId(isLevel(level) ? level : 'medium', n)] };
  }
  if (!r.members[seat] || !levelOf(r.members[seat])) fail('Dort sitzt kein Computergegner.');
  if (isLevel(level)) return { ...r, members: r.members.map((m, i) => (i === seat ? botId(level, botNumber(m)) : m)) };
  const stay = (_: unknown, i: number) => i !== seat;
  return { ...r, names: r.names.filter(stay), looks: looksOf(r).filter(stay), members: r.members.filter(stay) };
}

/** Bauschritte aus einer Anfrage. */
const readBuild = (actions: unknown): Action[] => (Array.isArray(actions) && actions.length <= 40 && actions.every((a) => a?.type === 'place' || a?.type === 'settle') ? actions : fail('Dieser Zug ist nicht erlaubt.'));

/** `null`: Der Raum wird gelöscht. */
function change(r: Room, uid: string, req: Exclude<Request, { type: 'create' | 'get' | 'peek' }>, now: number): Room | null {
  const me = r.members.indexOf(uid), left = r.game?.left ?? [];
  if (req.type === 'join') {
    // Wer gegangen ist, kann mit dem Link wieder einsteigen.
    if (left.includes(me)) return { ...r, game: { ...r.game!, left: left.filter((i) => i !== me) } };
    if (me >= 0) return r;
    if (r.status !== 'lobby') fail('Diese Partie läuft schon.');
    if (r.members.length >= MAX_PLAYERS) fail('Der Raum ist voll.');
    return { ...r, names: [...r.names, cleanName(req.name)], looks: [...looksOf(r), freeLook(req.look, looksOf(r))], members: [...r.members, uid] };
  }
  if (req.type === 'claim') {
    if (me >= 0) return r;
    const at = Number(req.seat);
    if (r.status === 'lobby' || !r.game || !Number.isInteger(at) || !r.members[at] || levelOf(r.members[at])) fail('Diesen Platz gibt es nicht.');
    return { ...r, members: r.members.map((m, i) => (i === at ? uid : m)), game: { ...r.game!, left: left.filter((i) => i !== at), moved: { who: at, at: now } } };
  }
  if (me < 0) fail('Du gehörst nicht zu diesem Raum.');
  if (left.includes(me)) fail('Du hast dieses Spiel verlassen.');
  if (req.type === 'close') return me === hostOf(r) ? null : fail('Löschen kann nur, wer den Raum leitet.');
  if (req.type === 'leave') {
    if (peopleOf({ ...r, bots: botsOf(r.members) }).length <= 1) return null;
    if (r.game) return { ...r, game: tally({ ...r.game, left: [...left, me] }, now) };
    const stay = (_: unknown, i: number) => i !== me;
    return { ...r, names: r.names.filter(stay), looks: looksOf(r).filter(stay), members: r.members.filter(stay) };
  }
  if (req.type === 'look') {
    if (r.status !== 'lobby') fail('Dein Tier kannst du nur vor dem Start ändern.');
    const looks = looksOf(r);
    if (!LOOKS.includes(req.look)) fail('Dieses Tier gibt es nicht.');
    if (looks.some((l, i) => i !== me && l === req.look)) fail('Dieses Tier hat schon jemand.');
    looks[me] = req.look;
    return { ...r, looks };
  }
  if (req.type === 'seatBot') {
    if (me !== hostOf(r)) fail('Das kann nur, wer den Raum leitet.');
    if (r.status !== 'lobby') fail('Computergegner gehen nur vor dem Start.');
    return seatBot(r, req.seat === null ? null : Number(req.seat), req.level);
  }
  if (req.type === 'start' || req.type === 'again') {
    if (me !== hostOf(r)) fail('Starten kann nur, wer den Raum eröffnet hat.');
    if (r.status === 'playing') fail('Die Partie läuft schon.');
    const stay = (_: unknown, i: number) => !left.includes(i);
    if (left.length) r = { ...r, names: r.names.filter(stay), looks: looksOf(r).filter(stay), members: r.members.filter(stay) };
    if (r.members.length < 2) fail('Es braucht mindestens zwei am Tisch.');
    const mode = req.type === 'start' ? req.mode : r.game?.mode;
    const { packs, only, land } = req.type === 'start' ? req : r.game ?? {};
    const seconds = validSeconds(req.type === 'start' ? req.seconds : r.game?.clock?.seconds);
    const fresh: OnlineGame = newGame(r.members.length, randomInt(2 ** 31), mode === 'overlap' ? 'overlap' : 'turns', Array.isArray(packs) ? packs : [], only === true, LANDS.find((l) => l === land));
    if (req.type === 'start' ? req.played === true : r.game?.played) fresh.played = newPlayed(r.members.length);
    if (r.members.some(levelOf)) fresh.bots = botsOf(r.members);
    if (seconds) fresh.clock = newClock(fresh, seconds, now);
    return { ...r, status: 'playing', game: fresh };
  }
  // Schon erledigt, angehalten oder gerade wird abgestimmt: Der aktuelle Stand geht einfach zurück.
  if (req.type === 'bot' && (r.version !== req.at || r.status !== 'playing' || pausedBy(r.game) || r.game!.vote || botDue(r.game!) < 0)) return r;
  let g = r.status === 'playing' && r.game ? r.game : fail('Gerade läuft keine Partie.');
  if (g.vote && now - g.vote.at >= VOTE_MS) {
    g = dropVote(g, now, { who: g.vote.who, ok: false, at: g.vote.at });
    if (req.type === 'vote') return { ...r, game: g };
  }
  if (req.type === 'vote') {
    const v = g.vote;
    if (!v || v.yes.includes(me) || v.no.includes(me)) return r;
    if (v.who === me) return req.yes ? r : { ...r, game: dropVote(g, now) };
    return { ...r, game: tally({ ...g, vote: { ...v, ...(req.yes ? { yes: [...v.yes, me] } : { no: [...v.no, me] }) } }, now) };
  }
  if (g.vote && req.type === 'timeout') return r;
  if (g.vote && req.type !== 'draft') fail('Erst wird abgestimmt, ob ein Zug zurückgenommen wird.');
  if (req.type === 'pause') {
    if (!!pausedBy(g) === !!req.on) return r;
    if (!g.clock) { const { halt: _, ...rest } = g; return { ...r, game: req.on ? { ...g, halt: { at: now, by: me } } : rest }; }
    return { ...r, game: { ...g, clock: req.on ? pauseClock(g.clock, me, now) : resumeClock(g.clock, now) } };
  }
  if (pausedBy(g) && !g.vote) return req.type === 'timeout' ? r : fail('Die Partie ist gerade pausiert.');
  if (req.type === 'undo') return { ...r, game: askVote(g, me, req.to, now) ?? fail('Das lässt sich nicht mehr zurücknehmen.') };
  // Der eigene Zug läuft danach einfach weiter, auch die Uhr.
  if (req.type === 'adopt') return { ...r, game: adoptLate(g, me, String(req.card), readBuild(req.actions)) ?? fail('Dieses Tier geht gerade nicht.') };
  let next: OnlineGame, mover = me, plan: Action[] | null = null;
  if (req.type === 'bot') {
    mover = botDue(g);
    if (!g.players[mover].building) {
      const [take, ...build] = sentMoves(g, mover, req.actions) ?? botMoves(g, mover);
      next = play(g, mover, [take]);
      // Nacheinander sehen alle beim Bauen zu, deshalb endet der Zug erst mit der nächsten Anfrage.
      if (g.mode === 'turns') plan = build.slice(0, -1); else next = play(next, mover, build);
    } else {
      const done = (g.draft ?? []).concat({ type: 'finish' }).reduce<OnlineGame | null>((s, a) => s && apply(s, mover, a), g);
      next = done ?? play(g, mover, botMoves(g, mover));
    }
  } else if (req.type === 'take') {
    next = apply(g, me, { type: 'take', display: Number(req.display), card: req.card ?? null }) ?? fail('Das geht gerade nicht.');
  } else if (req.type === 'finish' || req.type === 'draft') {
    const actions = readBuild(req.actions);
    if (req.type === 'draft') {
      if (g.mode !== 'turns' || !g.players[me].building) fail('Gerade gibt es nichts zu zeigen.');
      play(g, me, actions);
      return { ...r, game: { ...g, draft: actions } };
    }
    next = play(g, me, [...actions, { type: 'finish' }]);
  } else if (req.type === 'timeout') {
    // Zu früh oder schon erledigt: nichts ändern, der aktuelle Stand geht zurück.
    const ends = g.clock?.ends ?? [], late = (i: number, wait: number) => ends[i] != null && now >= ends[i]! + wait;
    mover = late(me, -500) ? me : ends.findIndex((_, i) => late(i, OTHERS_WAIT_MS));
    if (mover < 0) return r;
    if (now > ends[mover]! + ABANDONED_MS) return { ...r, game: { ...g, clock: pauseClock(refillClock(g.clock!, now), -1, now) } };
    const own = mover === me ? readBuild(req.actions) : g.players[mover].building ? g.draft ?? [] : [];
    const built = g.players[mover].building ? own.reduce<OnlineGame>((s, a) => apply(s, mover, a) ?? s, g) : g;
    next = play(built, mover, g.bots?.[mover] ? botMoves(built, mover) : randomTurn(built, mover, randomInt));
  } else {
    if (now - r.changed < NUDGE_MS) fail('Gib den anderen noch etwas Zeit.');
    const who = canTake(g, g.taker) ? g.taker : g.players.findIndex((p) => p.building);
    if (who < 0 || who === me) fail('Es wartet gerade niemand anderes.');
    mover = who;
    next = play(g, who, g.players[who].building ? botFinish(g, who) : botTurn(g, who)!);
  }
  next = remember(g, next, mover, !!g.bots?.[mover]);
  delete next.draft;
  if (plan) next.draft = plan;
  if (g.clock) next.clock = runClock(next, g.clock, now, next.players[mover].building ? -1 : mover);
  return { ...r, game: next, status: next.over ? 'over' : 'playing' };
}

export async function handle(store: Store, uid: string, req: Request, now = Date.now()): Promise<RoomView> {
  if (req.type === 'create') {
    const name = cleanName(req.name);
    if (await store.recentRooms(uid) >= 10) fail('Du hast gerade sehr viele Räume eröffnet. Versuch es später wieder.');
    for (let i = 0; i < 5; i++) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
      const room: Room = { code, version: 1, status: 'lobby', names: [name], looks: [freeLook(req.look, [])], members: [uid], game: null, changed: now };
      if (await store.insert(room)) return view(room, uid, now);
    }
    return fail('Der Raum konnte nicht eröffnet werden. Versuch es noch einmal.');
  }
  const code = cleanCode(String(req.code ?? ''));
  for (let i = 0; i < 6; i++) {
    const room = await store.load(code) ?? fail('Diesen Raum gibt es nicht. Prüfe den Code.');
    // Wer den Code kennt, sieht nur Namen und Tiere, nicht die Partie.
    if (req.type === 'peek') return { ...view(room, uid, now), game: null };
    if (req.type === 'get') {
      if (room.game?.left?.includes(room.members.indexOf(uid))) fail('Du hast dieses Spiel verlassen.');
      return room.members.includes(uid) ? view(room, uid, now) : fail('Du gehörst nicht zu diesem Raum.');
    }
    const next = change(room, uid, req, now);
    if (next === room) return view(room, uid, now);
    if (!next) { await store.remove(code); return view(room, uid, now); }
    const moved = playForLeft(next, now), saved = { ...moved, game: moved.game && countPlayed(moved.game, now), version: room.version + 1, changed: now };
    if (await store.save(saved, room.version)) return view(saved, uid, now);
  }
  return fail('Gerade ist viel los. Versuch es noch einmal.');
}
