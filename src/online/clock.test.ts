import { describe, expect, it } from 'vitest';
import { freeCells } from '../engine/game';
import { ABANDONED_MS } from './clock';
import type { Request } from './protocol';
import { handle, type Room, type Store } from './server';

async function table(n: number, start: object) {
  const rooms = new Map<string, Room>();
  const store: Store = {
    load: async (c) => structuredClone(rooms.get(c) ?? null),
    insert: async (r) => !!rooms.set(r.code, structuredClone(r)),
    save: async (r, v) => rooms.get(r.code)?.version === v && !!rooms.set(r.code, structuredClone(r)),
    remove: async () => {}, recentRooms: async () => 0,
  };
  const { code } = await handle(store, 'u0', { type: 'create', name: 'A' });
  for (let i = 1; i < n; i++) await handle(store, `u${i}`, { type: 'join', code, name: `P${i}` });
  const call = (u: number, r: object, now: number) => handle(store, `u${u}`, { code, ...r } as Request, now);
  await call(0, { type: 'start', mode: 'turns', ...start }, 0);
  return { call, code, room: () => rooms.get(code)! };
}

describe('Zeit pro Zug', () => {
  it('ohne Einstellung gibt es keine Uhr, sonst gilt sie begrenzt', async () => {
    expect((await table(2, {})).room().game!.clock).toBeUndefined();
    expect((await table(2, { seconds: 3 })).room().game!.clock!.seconds).toBe(10);
    expect((await table(2, { seconds: 'x' })).room().game!.clock).toBeUndefined();
    expect((await table(2, { seconds: 37 })).room().game!.clock).toMatchObject({ seconds: 37, ends: [38000, null], paused: null });
  });
  it('vor Ablauf passiert nichts, danach zieht der Computer ohne Tier und die nächste Person bekommt volle Zeit', async () => {
    const t = await table(3, { seconds: 30 });
    expect((await t.call(1, { type: 'timeout', actions: [] }, 32000)).version).toBe(t.room().version);
    expect(t.room().game!.players[0].cells.every((c) => !c.stack.length)).toBe(true);
    const v = await t.call(1, { type: 'timeout', actions: [] }, 34500);
    expect(v.game!.players[0].cards).toEqual([]);
    expect(v.game!.players[0].cells.flatMap((c) => c.stack)).toHaveLength(3);
    expect(v.game!.taker).toBe(1);
    expect(v.game!.clock!.ends).toEqual([null, 34500 + 31000, null]);
    // Eine doppelte Meldung ändert nichts mehr.
    expect((await t.call(2, { type: 'timeout', actions: [] }, 34600)).version).toBe(v.version);
  });
  it('schon Gelegtes bleibt liegen, eigenes und bei anderen das zuletzt gezeigte', async () => {
    const t = await table(2, { seconds: 30 });
    await t.call(0, { type: 'take', display: 0, card: null }, 5000);
    expect(t.room().game!.clock!.ends[0]).toBe(31000);
    const stone = t.room().game!.players[0].hand[1];
    const v = await t.call(0, { type: 'timeout', actions: [{ type: 'place', hand: 1, cell: 7 }] }, 31000);
    expect(v.game!.players[0].cells[7].stack[0]).toBe(stone);
    expect(v.game!.players[0].building).toBe(false);
    await t.call(1, { type: 'take', display: 1, card: null }, 40000);
    const second = t.room().game!.players[1].hand[0];
    await t.call(1, { type: 'draft', actions: [{ type: 'place', hand: 0, cell: 3 }] }, 41000);
    const w = await t.call(0, { type: 'timeout', actions: [] }, 62000 + 3000);
    expect(w.game!.players[1].cells[3].stack[0]).toBe(second);
    expect(w.game!.players[1].cells.flatMap((c) => c.stack)).toHaveLength(3);
  });
  it('Pause hält die Zeit für alle an, jede Person darf sie beenden', async () => {
    const t = await table(2, { seconds: 30 });
    await t.call(1, { type: 'pause', on: true }, 11000);
    await expect(t.call(0, { type: 'take', display: 0, card: null }, 12000)).rejects.toThrow('pausiert');
    expect((await t.call(1, { type: 'timeout', actions: [] }, 900000)).game!.clock!.paused).toEqual({ at: 11000, by: 1 });
    const v = await t.call(0, { type: 'pause', on: false }, 1000000);
    expect(v.game!.clock).toMatchObject({ paused: null, ends: [1020000, null] });
  });
  it('war niemand da, hält das Spiel an statt blind zu ziehen', async () => {
    const t = await table(2, { seconds: 30 });
    const later = 31000 + ABANDONED_MS + 1;
    const v = await t.call(1, { type: 'timeout', actions: [] }, later);
    expect(v.game!.clock!.paused!.by).toBe(-1);
    expect(v.game!.players[0].cells.every((c) => !c.stack.length)).toBe(true);
    expect((await t.call(1, { type: 'pause', on: false }, later + 5000)).game!.clock!.ends[0]).toBe(later + 36000);
  });
  it('ganze Partien nur mit abgelaufener Zeit enden regelgerecht, beide Spielweisen', async () => {
    for (const mode of ['turns', 'overlap']) for (const n of [2, 5]) {
      const t = await table(n, { seconds: 10, mode });
      let now = 0;
      for (let i = 0; i < 200 && t.room().status === 'playing'; i++) {
        const { ends } = t.room().game!.clock!;
        expect(ends.some((e) => e !== null)).toBe(true);
        now = Math.min(...ends.filter((e): e is number => e !== null)) + 3000;
        await t.call(i % n, { type: 'timeout', actions: [] }, now);
      }
      const g = t.room().game!;
      expect(t.room().status).toBe('over');
      expect(g.clock!.ends.every((e) => e === null)).toBe(true);
      expect(new Set(g.players.map((p) => p.cells.flatMap((c) => c.stack).length)).size).toBe(1);
      expect(g.bag.length === 0 || g.players.some((p) => freeCells(p) <= 2)).toBe(true);
    }
  });
});
