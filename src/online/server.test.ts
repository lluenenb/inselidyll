import { describe, expect, it } from 'vitest';
import { botFinish } from '../engine/bot';
import { handle, type Room, type Store } from './server';
import { NUDGE_MS, type Request } from './protocol';

function memory(): Store & { rooms: Map<string, Room> } {
  const rooms = new Map<string, Room>();
  return {
    rooms,
    load: async (c) => structuredClone(rooms.get(c) ?? null),
    insert: async (r) => (rooms.has(r.code) ? false : (rooms.set(r.code, structuredClone(r)), true)),
    save: async (r, v) => (rooms.get(r.code)?.version !== v ? false : (rooms.set(r.code, structuredClone(r)), true)),
    remove: async (c) => { rooms.delete(c); },
    recentRooms: async () => 0,
  };
}
async function table(n: number) {
  const store = memory();
  const { code } = await handle(store, 'u0', { type: 'create', name: 'Laura' });
  for (let i = 1; i < n; i++) await handle(store, `u${i}`, { type: 'join', code: code.toLowerCase(), name: `P${i}` });
  return { store, code, call: (u: number, r: object, now?: number) => handle(store, `u${u}`, { code, ...r } as Request, now) };
}

describe('Online-Raum', () => {
  it('nimmt höchstens fünf Personen auf und startet nur durch die Gastgeberin', async () => {
    const { call, store, code } = await table(5);
    await expect(handle(store, 'u9', { type: 'join', code, name: 'X' })).rejects.toThrow('voll');
    await expect(call(1, { type: 'start', mode: 'overlap' })).rejects.toThrow('eröffnet');
    expect((await call(0, { type: 'start', mode: 'overlap' })).game!.players).toHaveLength(5);
    await expect(handle(store, 'u9', { type: 'get', code })).rejects.toThrow('gehörst nicht');
  });
  it('Landschaft und „nur neue Tiere“ gelten für alle und bleiben bei der nächsten Partie', async () => {
    const { call } = await table(2), v = await call(0, { type: 'start', mode: 'turns', packs: ['magie', 'nordpol'], only: true, land: 'winter' });
    expect([v.game!.land, v.game!.only, v.game!.packs]).toEqual(['winter', true, ['nordpol', 'magie']]);
    expect((await call(1, { type: 'get' })).game!.land).toBe('winter');
    const other = await table(2), w = await other.call(0, { type: 'start', mode: 'turns', land: '<b>' });
    expect([w.game!.land, w.game!.only]).toEqual([undefined, undefined]);
  });
  it('mit einem neuen Gerät übernimmt man seinen Platz in der laufenden Partie', async () => {
    const { store, code, call } = await table(3);
    await expect(call(7, { type: 'claim', seat: 1 })).rejects.toThrow('Platz');
    await call(0, { type: 'start', mode: 'turns' }); await call(0, { type: 'pause', on: true });
    const seen = await call(7, { type: 'peek' });
    expect([seen.me, seen.game, seen.names]).toEqual([-1, null, ['Laura', 'P1', 'P2']]);
    await expect(call(7, { type: 'claim', seat: 5 })).rejects.toThrow('Platz');
    const before = structuredClone(store.rooms.get(code)!.game!), v = await call(7, { type: 'claim', seat: 1 }, 9000);
    expect([v.me, v.game!.halt?.by, v.game!.moved]).toEqual([1, 0, { who: 1, at: 9000 }]);
    expect(store.rooms.get(code)!.game!.players).toEqual(before.players);
    await expect(call(1, { type: 'get' })).rejects.toThrow('gehörst nicht');
    expect((await call(0, { type: 'claim', seat: 2 })).me).toBe(0);
    await call(2, { type: 'leave' }); expect((await call(8, { type: 'claim', seat: 2 })).game!.left).toEqual([]);
  });
  it('jede Person hat ein eigenes Tier und kann es vor dem Start ändern', async () => {
    const store = memory();
    const { code } = await handle(store, 'a', { type: 'create', name: 'A', look: 'fox' });
    expect((await handle(store, 'b', { type: 'join', code, name: 'B', look: 'fox' })).looks).toEqual(['fox', 'frog']);
    expect((await handle(store, 'b', { type: 'look', code, look: 'panther' })).looks).toEqual(['fox', 'panther']);
    await expect(handle(store, 'b', { type: 'look', code, look: 'fox' })).rejects.toThrow('schon jemand');
    await expect(handle(store, 'b', { type: 'look', code, look: 'drache' })).rejects.toThrow('gibt es nicht');
    await handle(store, 'a', { type: 'start', code, mode: 'turns' });
    await expect(handle(store, 'b', { type: 'look', code, look: 'owl' })).rejects.toThrow('vor dem Start');
    store.rooms.get(code)!.looks = [];
    expect((await handle(store, 'a', { type: 'get', code })).looks).toEqual(['frog', 'squirrel']);
  });
  it('Wartezimmer verlassen: Platz wird frei, die nächste Person leitet, der letzte löscht', async () => {
    const { call, store, code } = await table(3);
    await call(0, { type: 'leave' });
    expect(store.rooms.get(code)!.names).toEqual(['P1', 'P2']);
    await expect(call(2, { type: 'close' })).rejects.toThrow('leitet');
    expect((await call(1, { type: 'start', mode: 'turns' })).game!.players).toHaveLength(2);
    await call(1, { type: 'leave' });
    await call(2, { type: 'leave' });
    expect(store.rooms.size).toBe(0);
  });
  for (const mode of ['turns', 'overlap'] as const) it(`Mitten im Spiel gehen (${mode}): der Computer zieht bis zum Ende weiter`, async () => {
    const { call, store, code } = await table(3);
    await call(0, { type: 'start', mode, seconds: 30 });
    await call(0, { type: 'take', display: 0, card: null });
    await call(0, { type: 'leave' });
    await expect(call(0, { type: 'get' })).rejects.toThrow('verlassen');
    await expect(call(0, { type: 'take', display: 0, card: null })).rejects.toThrow('verlassen');
    const game = () => store.rooms.get(code)!.game!;
    expect(game().players[0].building).toBe(false);
    expect(game().taker).toBe(1);
    await call(2, { type: 'leave' });
    for (let i = 0; i < 60 && !game().over; i++) {
      expect(game().clock!.ends[1]).not.toBeNull();
      await call(1, { type: 'take', display: game().displays.findIndex((d) => d.length), card: null });
      await call(1, { type: 'finish', actions: botFinish(game(), 1).slice(0, -1) });
    }
    expect(store.rooms.get(code)!.status).toBe('over');
    // Zurück über den Link, danach eine neue Partie nur mit den Anwesenden.
    await call(2, { type: 'join', name: 'P2' });
    const again = await call(1, { type: 'again' });
    expect(again.names).toEqual(['P1', 'P2']);
    expect(again.game!.players).toHaveLength(2);
    expect(again.game!.left).toBeUndefined();
    await call(1, { type: 'close' });
    expect(store.rooms.size).toBe(0);
  });
  it('verrät Beutel und Kartenstapel nie', async () => {
    const { call, store, code } = await table(2);
    const v = await call(0, { type: 'start', mode: 'overlap' });
    expect(v.game!.bag).toEqual([]);
    expect(v.game!.deck).toEqual([]);
    expect(store.rooms.get(code)!.game!.bag.length).toBe(135);
    expect(JSON.stringify(v)).not.toContain('u1');
  });
  it('lehnt fremde, falsche und unvollständige Züge ab', async () => {
    const { call } = await table(2);
    await call(0, { type: 'start', mode: 'overlap' });
    await expect(call(1, { type: 'take', display: 0, card: null })).rejects.toThrow();
    await call(0, { type: 'take', display: 0, card: null });
    await expect(call(0, { type: 'finish', actions: [] })).rejects.toThrow();
    await expect(call(0, { type: 'finish', actions: [{ type: 'take', display: 1, card: null }] })).rejects.toThrow();
  });
  it('spielt eine ganze Partie zu fünft mit überlappenden Zügen', async () => {
    const { call, store, code } = await table(5);
    await call(0, { type: 'start', mode: 'overlap' });
    for (let k = 0; k < 400 && store.rooms.get(code)!.status !== 'over'; k++) {
      const g = store.rooms.get(code)!.game!;
      const building = g.players.map((p, i) => (p.building ? i : -1)).filter((i) => i >= 0);
      try { await call(g.taker, { type: 'take', display: g.displays.findIndex((d) => d.length), card: null }); if (building.length < 2) continue; } catch { /* erst müssen andere fertig werden */ }
      const now = store.rooms.get(code)!.game!, who = now.players.findIndex((p) => p.building);
      if (who >= 0) await call(who, { type: 'finish', actions: botFinish(now, who).slice(0, -1) });
    }
    expect(store.rooms.get(code)!.status).toBe('over');
    expect((await call(0, { type: 'again' })).status).toBe('playing');
  });
  it('lässt den Computer erst nach der Wartezeit einspringen', async () => {
    const { call, store, code } = await table(2);
    await call(0, { type: 'start', mode: 'overlap' });
    const { changed } = store.rooms.get(code)!;
    await expect(call(1, { type: 'nudge' }, changed + 1000)).rejects.toThrow('Zeit');
    expect((await call(1, { type: 'nudge' }, changed + NUDGE_MS + 1)).game!.taker).toBe(1);
  });
  it('gleichzeitiges Beitreten geht nicht verloren', async () => {
    const { store, code } = await table(1);
    await Promise.all([1, 2, 3].map((i) => handle(store, `u${i}`, { type: 'join', code, name: `P${i}` })));
    expect(store.rooms.get(code)!.names).toHaveLength(4);
  });
  it('nacheinander: niemand nimmt, solange gebaut wird, und alle sehen den Zwischenstand', async () => {
    const { call } = await table(3);
    await call(0, { type: 'start', mode: 'turns' });
    const v = await call(0, { type: 'take', display: 2, card: null });
    await expect(call(1, { type: 'take', display: 0, card: null })).rejects.toThrow();
    const place = { type: 'place', hand: 0, cell: 4 };
    await call(0, { type: 'draft', actions: [place] });
    expect((await call(2, { type: 'get' })).game!.draft).toEqual([place]);
    await expect(call(1, { type: 'draft', actions: [place] })).rejects.toThrow();
    await expect(call(0, { type: 'draft', actions: [place, place, place, place] })).rejects.toThrow();
    const done = await call(0, { type: 'finish', actions: botFinish(v.game!, 0).slice(0, -1) });
    expect(done.game!.draft).toBeUndefined();
    expect((await call(1, { type: 'take', display: 0, card: null })).game!.players[1].building).toBe(true);
  });
});
