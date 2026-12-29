// Kleiner Spielserver im Arbeitsspeicher zum Entwickeln und Testen ohne Supabase.
import { createServer } from 'node:http';
import { handle, PlayError, type Room } from '../src/online/server';

const rooms = new Map<string, Room>();
const store = {
  load: async (c: string) => structuredClone(rooms.get(c) ?? null),
  insert: async (r: Room) => !rooms.has(r.code) && !!rooms.set(r.code, r),
  save: async (r: Room, v: number) => rooms.get(r.code)?.version === v && !!rooms.set(r.code, r),
  recentRooms: async () => 0,
};
createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; }).on('end', async () => {
    const reply = (x: unknown) => res.writeHead(200, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }).end(JSON.stringify(x));
    if (req.method !== 'POST') return reply({});
    const asked = JSON.parse(body), uid = String(req.headers['x-user']);
    if (asked.type === 'close') { if (rooms.get(asked.code)?.members[0] === uid) rooms.delete(asked.code); return reply({}); }
    try { reply(await handle(store, String(req.headers['x-user']), JSON.parse(body))); }
    catch (e) { reply({ error: e instanceof PlayError ? e.message : 'Fehler' }); if (!(e instanceof PlayError)) console.error(e); }
  });
}).listen(8790);
