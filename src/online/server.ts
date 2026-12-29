import { apply, canTake, newGame, type Action, type Game } from '../engine/game';
import { botFinish, botTurn } from '../engine/bot';
import { cleanCode, CODE_LENGTH, CODE_LETTERS, freeLook, looksOf, LOOKS, MAX_PLAYERS, NUDGE_MS, type Request, type RoomView, type Status } from './protocol';

export interface Room { code: string; version: number; status: Status; names: string[]; looks: string[]; members: string[]; game: Game | null; changed: number }
export interface Store {
  load(code: string): Promise<Room | null>;
  /** false, wenn der Code schon vergeben ist. */
  insert(room: Room): Promise<boolean>;
  /** false, wenn inzwischen jemand anderes gespeichert hat. */
  save(room: Room, expected: number): Promise<boolean>;
  recentRooms(uid: string): Promise<number>;
}

/** Fehler mit einer Meldung, die man den Spielenden zeigen kann. */
export class PlayError extends Error {}
const fail = (message: string): never => { throw new PlayError(message); };

/** Entfernt alles Verdeckte. */
export const publicGame = (g: Game | null): Game | null => g && { ...g, bag: [], deck: [] };
const view = (r: Room, uid: string): RoomView => ({
  code: r.code, version: r.version, status: r.status, names: r.names, looks: looksOf(r), game: publicGame(r.game), me: r.members.indexOf(uid), changed: r.changed,
});

const randomInt = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 16) : '') || fail('Bitte gib einen Namen ein.');
const play = (g: Game, who: number, actions: Action[]): Game => actions.reduce<Game>((s, a) => apply(s, who, a) ?? fail('Dieser Zug ist nicht erlaubt.'), g);

function change(r: Room, uid: string, req: Exclude<Request, { type: 'create' | 'get' }>, now: number): Room {
  const me = r.members.indexOf(uid);
  if (req.type === 'join') {
    if (me >= 0) return r;
    if (r.status !== 'lobby') fail('Diese Partie läuft schon.');
    if (r.members.length >= MAX_PLAYERS) fail('Der Raum ist voll.');
    return { ...r, names: [...r.names, cleanName(req.name)], looks: [...looksOf(r), freeLook(req.look, looksOf(r))], members: [...r.members, uid] };
  }
  if (me < 0) fail('Du gehörst nicht zu diesem Raum.');
  if (req.type === 'look') {
    if (r.status !== 'lobby') fail('Dein Tier kannst du nur vor dem Start ändern.');
    const looks = looksOf(r);
    if (!LOOKS.includes(req.look)) fail('Dieses Tier gibt es nicht.');
    if (looks.some((l, i) => i !== me && l === req.look)) fail('Dieses Tier hat schon jemand.');
    looks[me] = req.look;
    return { ...r, looks };
  }
  if (req.type === 'start' || req.type === 'again') {
    if (me !== 0) fail('Starten kann nur, wer den Raum eröffnet hat.');
    if (r.status === 'playing') fail('Die Partie läuft schon.');
    if (r.members.length < 2) fail('Es braucht mindestens zwei Personen.');
    const mode = req.type === 'start' ? req.mode : r.game?.mode;
    const packs = req.type === 'start' ? req.packs : r.game?.packs;
    return { ...r, status: 'playing', game: newGame(r.members.length, randomInt(2 ** 31), mode === 'overlap' ? 'overlap' : 'turns', Array.isArray(packs) ? packs : []) };
  }
  const g = r.status === 'playing' && r.game ? r.game : fail('Gerade läuft keine Partie.');
  let next: Game;
  if (req.type === 'take') {
    next = apply(g, me, { type: 'take', display: Number(req.display), card: req.card ?? null }) ?? fail('Das geht gerade nicht.');
  } else if (req.type === 'finish' || req.type === 'draft') {
    const actions = Array.isArray(req.actions) && req.actions.length <= 40 ? req.actions : fail('Dieser Zug ist nicht erlaubt.');
    if (actions.some((a) => a?.type !== 'place' && a?.type !== 'settle')) fail('Dieser Zug ist nicht erlaubt.');
    if (req.type === 'draft') {
      if (g.mode !== 'turns' || !g.players[me].building) fail('Gerade gibt es nichts zu zeigen.');
      play(g, me, actions);
      return { ...r, game: { ...g, draft: actions } };
    }
    next = play(g, me, [...actions, { type: 'finish' }]);
  } else {
    if (now - r.changed < NUDGE_MS) fail('Gib den anderen noch etwas Zeit.');
    const who = canTake(g, g.taker) ? g.taker : g.players.findIndex((p) => p.building);
    if (who < 0 || who === me) fail('Es wartet gerade niemand anderes.');
    next = play(g, who, g.players[who].building ? botFinish(g, who) : botTurn(g, who)!);
  }
  delete next.draft;
  return { ...r, game: next, status: next.over ? 'over' : 'playing' };
}

export async function handle(store: Store, uid: string, req: Request, now = Date.now()): Promise<RoomView> {
  if (req.type === 'create') {
    const name = cleanName(req.name);
    if (await store.recentRooms(uid) >= 10) fail('Du hast gerade sehr viele Räume eröffnet. Versuch es später wieder.');
    for (let i = 0; i < 5; i++) {
      const code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
      const room: Room = { code, version: 1, status: 'lobby', names: [name], looks: [freeLook(req.look, [])], members: [uid], game: null, changed: now };
      if (await store.insert(room)) return view(room, uid);
    }
    return fail('Der Raum konnte nicht eröffnet werden. Versuch es noch einmal.');
  }
  const code = cleanCode(String(req.code ?? ''));
  for (let i = 0; i < 6; i++) {
    const room = await store.load(code) ?? fail('Diesen Raum gibt es nicht. Prüfe den Code.');
    if (req.type === 'get') return room.members.includes(uid) ? view(room, uid) : fail('Du gehörst nicht zu diesem Raum.');
    const next = change(room, uid, req, now);
    if (next === room) return view(room, uid);
    const saved = { ...next, version: room.version + 1, changed: now };
    if (await store.save(saved, room.version)) return view(saved, uid);
  }
  return fail('Gerade ist viel los. Versuch es noch einmal.');
}
