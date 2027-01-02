import { describe, expect, it } from 'vitest';
import { botFinish, botTurn } from '../engine/bot';
import { botDue } from './bots';
import { guessHidden } from './hidden';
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
  it('Computergegner im Raum: dazuholen, umstellen, wegschicken, nur durch die Leitung', async () => {
    const { call, store, code } = await table(2);
    await expect(call(1, { type: 'seatBot', seat: null, level: 'hard' })).rejects.toThrow('leitet');
    await expect(call(0, { type: 'seatBot', seat: null, level: 'x' })).rejects.toThrow('Stufe');
    await expect(call(0, { type: 'seatBot', seat: 1, level: null })).rejects.toThrow('kein Computergegner');
    await call(0, { type: 'seatBot', seat: null, level: 'hard' }); await call(0, { type: 'seatBot', seat: null, level: 'easy' });
    expect((await call(0, { type: 'seatBot', seat: 2, level: 'master' })).bots).toEqual([null, null, 'master', 'easy']);
    for (const m of store.rooms.get(code)!.members.slice(2)) expect(m).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect((await call(0, { type: 'seatBot', seat: 2, level: null })).bots).toEqual([null, null, 'easy']);
    const v = await call(5, { type: 'join', name: 'Neu' });
    expect([v.me, v.bots, new Set(v.looks).size]).toEqual([3, [null, null, 'easy', null], 4]);
    // Geht die Leitung, übernimmt ein Mensch. Gehen alle Menschen, verschwindet der Raum.
    await call(0, { type: 'leave' }); await call(1, { type: 'leave' });
    expect((await call(5, { type: 'seatBot', seat: 0, level: 'hard' })).bots).toEqual(['hard', null]);
    await call(5, { type: 'leave' });
    expect(store.rooms.size).toBe(0);
  });
  for (const mode of ['turns', 'overlap'] as const) it(`Partie mit Computergegnern bis zum Ende (${mode})`, async () => {
    const { call, store, code } = await table(2);
    for (const level of ['easy', 'hard', 'medium']) await call(0, { type: 'seatBot', seat: null, level });
    await call(0, { type: 'start', mode, packs: ['thailand'], seconds: 60, played: true });
    const game = () => store.rooms.get(code)!.game!;
    await expect(call(7, { type: 'claim', seat: 2 })).rejects.toThrow('Platz');
    let shown = 0;
    for (let i = 0; i < 400 && !game().over; i++) {
      const who = botDue(game()), v = store.rooms.get(code)!.version;
      if (who >= 0) {
        // Beide Handys fragen zugleich: Nur ein Schritt zählt.
        await call(0, { type: 'bot', at: v }); await call(1, { type: 'bot', at: v });
        expect(store.rooms.get(code)!.version).toBe(v + 1);
        if (game().draft?.length) shown++;
      } else {
        const me = game().taker;
        expect(me).toBeLessThan(2);
        await call(me, { type: 'take', display: game().displays.findIndex((d) => d.length), card: null });
        await call(me, { type: 'finish', actions: botFinish(game(), me).slice(0, -1) });
      }
    }
    expect([game().over, store.rooms.get(code)!.status]).toEqual([true, 'over']);
    expect(shown > 0).toBe(mode === 'turns');
    expect(game().players.every((p) => p.cells.filter((c) => c.stack.length).length > 9)).toBe(true);
    expect(game().played!.ms.slice(2)).toEqual([0, 0, 0]);
    expect((await call(0, { type: 'again' })).game!.bots).toEqual([null, null, 'easy', 'hard', 'medium']);
  }, 60000);
  it('Zug vom Handy: erlaubte gelten, falsche rechnet der Server selbst; der Beutel lässt sich genau mitzählen', async () => {
    const { call, store, code } = await table(1);
    await call(0, { type: 'seatBot', seat: null, level: 'hard' });
    const game = () => store.rooms.get(code)!.game!, sorted = (l: string[]) => [...l].sort();
    await call(0, { type: 'start', mode: 'turns', packs: ['nordpol', 'magie'] });
    for (const good of [true, false, true]) {
      const seen = (await call(0, { type: 'take', display: 0, card: null })).game!, hidden = guessHidden(seen);
      expect(sorted(hidden.bag)).toEqual(sorted(game().bag)); expect(sorted(hidden.deck)).toEqual(sorted(game().deck));
      const v = await call(0, { type: 'finish', actions: botFinish(game(), 0).slice(0, -1) });
      const plan = botTurn(guessHidden(v.game!), 1)!, before = game().players[1].cells;
      const w = await call(0, { type: 'bot', at: v.version, actions: good ? plan : [{ type: 'take', display: 0, card: null }, { type: 'finish' }] });
      if (good) expect(w.game!.draft).toEqual(plan.slice(1, -1)); else expect(w.game!.draft!.filter((a) => a.type === 'place')).toHaveLength(3);
      const done = await call(0, { type: 'bot', at: w.version });
      expect(done.game!.players[1].building).toBe(false);
      expect(done.game!.players[1].cells).not.toEqual(before);
    }
  });
  it('allein mit Computergegnern: Zug zurücknehmen geht sofort, Pause hält sie an', async () => {
    const { call, store, code } = await table(1);
    await call(0, { type: 'seatBot', seat: null, level: 'hard' });
    await call(0, { type: 'start', mode: 'turns' });
    const room = () => store.rooms.get(code)!;
    await call(0, { type: 'take', display: 0, card: null });
    await call(0, { type: 'finish', actions: botFinish(room().game!, 0).slice(0, -1) });
    await call(0, { type: 'pause', on: true });
    const v = room().version; await call(0, { type: 'bot', at: v }); expect(room().version).toBe(v);
    await call(0, { type: 'pause', on: false });
    await call(0, { type: 'bot', at: room().version });
    expect(room().game!.players[1].building).toBe(true);
    const back = await call(0, { type: 'undo', to: 'finish' });
    expect([back.game!.players[0].building, back.game!.players[1].building, back.game!.draft]).toEqual([true, false, undefined]);
    expect(back.game!.players[1].cells.every((c) => !c.stack.length)).toBe(true);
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
