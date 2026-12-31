import { describe, expect, it } from 'vitest';
import { botFinish } from '../engine/bot';
import { handle, type Room, type Store } from './server';
import type { Request } from './protocol';
import { VOTE_MS } from './undo';

async function start(n: number, seconds: number | null = null, played = false) {
  const rooms = new Map<string, Room>();
  const store: Store = {
    load: async (c) => structuredClone(rooms.get(c) ?? null), insert: async (r) => (rooms.set(r.code, structuredClone(r)), true),
    save: async (r, v) => (rooms.get(r.code)?.version !== v ? false : (rooms.set(r.code, structuredClone(r)), true)), remove: async (c) => { rooms.delete(c); }, recentRooms: async () => 0,
  };
  const { code } = await handle(store, 'u0', { type: 'create', name: 'A' });
  const call = (u: number, r: object, now = 1000) => handle(store, `u${u}`, { code, ...r } as Request, now);
  for (let i = 1; i < n; i++) await call(i, { type: 'join', name: `P${i}` });
  await call(0, { type: 'start', mode: 'turns', seconds, played });
  const game = () => structuredClone(rooms.get(code)!.game!);
  const take = (u: number, tier = true, now?: number) => call(u, { type: 'take', display: 0, card: tier ? game().market.find((id) => !game().players[u].cards.some((c) => c.id === id)) : null }, now);
  const finish = (u: number, now?: number) => call(u, { type: 'finish', actions: botFinish(game(), u).slice(0, -1) }, now);
  return { call, game, take, finish };
}
const core = (g: any) => ({ players: g.players, displays: g.displays, market: g.market, taker: g.taker, round: g.round, skipped: g.skipped, ending: g.ending, bag: [...g.bag].sort(), deck: [...g.deck].sort() });

describe('Zug zurücknehmen auf Abstimmung', () => {
  it('Mehrheit stimmt zu: alles steht wieder wie vorher, auch wenn die nächste Person schon begonnen hat', async () => {
    const t = await start(4), first = t.game();
    await t.take(0); const built = t.game();
    await t.finish(0); await t.take(1); const later = t.game();
    await expect(t.call(2, { type: 'undo', to: 'take' })).rejects.toThrow('nicht mehr');
    await t.call(0, { type: 'undo', to: 'finish' });
    await expect(t.finish(1)).rejects.toThrow('abgestimmt');
    await t.call(1, { type: 'vote', yes: true }); expect(t.game().vote!.yes).toEqual([1]);
    await t.call(1, { type: 'vote', yes: true }); expect(t.game().vote!.yes).toEqual([1]);
    await t.call(2, { type: 'vote', yes: true });
    expect(core(t.game())).toEqual(core(built));
    expect(t.game().voted!.ok).toBe(true);
    await t.call(0, { type: 'undo', to: 'take' });
    await t.call(3, { type: 'vote', yes: true }); await t.call(2, { type: 'vote', yes: true });
    expect(core(t.game())).toEqual(core(first));
    await t.take(0); await t.finish(0); await t.take(1); expect(t.game().players[1].hand).toEqual(later.players[1].hand.length ? expect.any(Array) : []);
  });
  it('Ablehnung, Zurückziehen, Ablauf und Verlassen ändern nichts am Spielstand', async () => {
    const t = await start(3); await t.take(0); const before = core(t.game());
    await t.call(0, { type: 'undo', to: 'take' }); await t.call(1, { type: 'vote', yes: false });
    expect(core(t.game())).toEqual(before); expect(t.game().vote).toBeUndefined(); expect(t.game().voted!.ok).toBe(false);
    await t.call(0, { type: 'undo', to: 'take' }); await t.call(0, { type: 'vote', yes: false }); expect(t.game().vote).toBeUndefined();
    await t.call(0, { type: 'undo', to: 'take' }, 5000); await t.finish(0, 5000 + VOTE_MS); expect(t.game().taker).toBe(1); expect(t.game().vote).toBeUndefined();
    await t.call(0, { type: 'undo', to: 'finish' }, 9e5); await t.call(1, { type: 'vote', yes: true }, 9e5); await t.call(2, { type: 'leave' }, 9e5);
    expect(t.game().players[0].building).toBe(true); expect(t.game().vote).toBeUndefined();
  });
  it('ist die nächste Person fertig, geht es nicht mehr; die Uhr ruht beim Abstimmen', async () => {
    const t = await start(2, 60); await t.take(0, false, 2000); await t.finish(0, 3000); await t.take(1, false, 4000);
    const ends = t.game().clock!.ends[1]!;
    await t.call(0, { type: 'undo', to: 'take' }, 10000); await t.call(1, { type: 'vote', yes: false }, 30000);
    expect(t.game().clock!.ends[1]).toBe(ends + 20000);
    await t.call(0, { type: 'undo', to: 'take' }, 31000); await t.call(1, { type: 'vote', yes: true }, 40000);
    expect(t.game().clock).toMatchObject({ paused: null, ends: [101000, null] }); expect(t.game().skipped).toBe(0);
    await t.take(0, true, 41000); await t.finish(0, 42000); await t.take(1, true, 43000); await t.finish(1, 44000);
    await expect(t.call(0, { type: 'undo', to: 'finish' }, 45000)).rejects.toThrow('nicht mehr');
  });
  it('Spielzeit zählt nur, wer dran ist; Abstimmung und Pause zählen nicht', async () => {
    const t = await start(2, 60); expect(t.game().played).toBeUndefined();
    const u = await start(2, 600, true), ms = () => t2().played!.ms, t2 = u.game;
    await u.take(0, true, 6000); expect(ms()).toEqual([0, 0]); expect(t2().played!.from).toEqual([1000, null]);
    await u.finish(0, 21000); expect(ms()).toEqual([20000, 0]);
    await u.call(0, { type: 'undo', to: 'finish' }, 31000); expect(ms()).toEqual([20000, 10000]);
    await u.call(1, { type: 'vote', yes: true }, 71000); await u.call(0, { type: 'pause', on: true }, 76000);
    await u.call(0, { type: 'pause', on: false }, 99000); await u.finish(0, 100000);
    expect(ms()).toEqual([26000, 10000]); expect(t2().played!.from).toEqual([null, 100000]);
  });
  it('Pause geht auch ohne Zeitlimit und hält die Spielzeit an', async () => {
    const t = await start(3, null, true); await t.take(0, true, 2000);
    await t.call(1, { type: 'pause', on: true }, 5000); expect(t.game().halt).toEqual({ at: 5000, by: 1 });
    await expect(t.finish(0, 6000)).rejects.toThrow('pausiert'); await expect(t.call(0, { type: 'undo', to: 'take' }, 6000)).rejects.toThrow('pausiert');
    await t.call(2, { type: 'pause', on: false }, 90000); expect(t.game().halt).toBeUndefined();
    await t.finish(0, 91000); expect(t.game().played!.ms).toEqual([5000, 0, 0]);
  });
  it('viele zufällige Rücknahmen: Steine und Tiere bleiben vollständig', async () => {
    const t = await start(2), sum = (g: any) => [g.bag.length + g.displays.flat().length + g.players.flatMap((p: any) => [...p.hand, ...p.cells.flatMap((c: any) => c.stack)]).length, new Set([...g.deck, ...g.market, ...g.players.flatMap((p: any) => p.cards.map((c: any) => c.id))]).size, g.deck.length + g.market.length + g.players.flatMap((p: any) => p.cards).length];
    const all = sum(t.game());
    for (let i = 0; i < 14; i++) {
      const u = t.game().taker; await t.take(u, i % 5 < 2 && t.game().players[u].cards.length < 4); 
      if (i % 3) await t.finish(u);
      if (i % 3 === 0 || i % 4 === 1) { const old = t.game(); await t.call(u, { type: 'undo', to: i % 3 && i % 2 ? 'finish' : 'take' }); await t.call(1 - u, { type: 'vote', yes: true }); expect(old.taker).not.toBe(undefined); }
      expect(sum(t.game())).toEqual(all);
      if (t.game().players[u].building) await t.finish(u);
    }
    expect(JSON.stringify(t.game().steps).length).toBeLessThan(8000);
  });
});
