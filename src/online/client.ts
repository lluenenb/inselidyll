import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { botsOf } from './bots';
import { looksOf, type Request, type RoomView } from './protocol';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
/** Nur für Tests: Adresse eines lokalen Servers aus tools/dev-server.ts. */
const local = import.meta.env.VITE_LOCAL_SERVER as string | undefined;
export const onlineReady = !!((url && key) || local);

/** Mit ?platz=2 in der Adresse ist derselbe Browser eine zweite Person. Gedacht zum Ausprobieren in zwei Tabs. */
export const seat = new URLSearchParams(location.search).get('platz')?.replace(/\W/g, '') ?? '';
const ROOM = `hexenhain.raum.v1${seat}`, NAME = `hexenhain.name.v1${seat}`;
export const read = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
export const write = (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ohne Speicher spielbar */ } };
export const lastRoom = () => read(ROOM);
export const rememberRoom = (code: string) => write(ROOM, code);
export const lastName = () => read(NAME);
const LOOK = `inselidyll.tier.v1${seat}`;
export const lastLook = () => read(LOOK);
const EDITED = `inselidyll.geaendert.v1${seat}`;
/** Wurden Name oder Tier hier geändert, seit das Profil zuletzt abgeglichen wurde? */
export const profileEdited = (set?: boolean) => { if (set !== undefined) write(EDITED, set ? 'ja' : ''); return !!read(EDITED); };
const edit = (key: string, value: string) => { if (read(key) !== value) { write(key, value); profileEdited(true); } };
export const rememberLook = (id: string) => edit(LOOK, id);
export const rememberName = (name: string) => edit(NAME, name);
export const forgetName = () => { write(NAME, ''); write(LOOK, ''); profileEdited(false); };

/** Der Server ist erreichbar, lehnt aber ab. Der Text geht so an die Spielenden. */
class ServerError extends Error {}

let client: SupabaseClient | null = null;
let uid = '';
export const forgetUser = () => { uid = ''; };
let connecting: Promise<SupabaseClient> | null = null;
/** Gleichzeitige Anfragen teilen sich eine Anmeldung, sonst wäre ein neues Gerät mehrere Personen auf einmal. */
export const connect = () => (connecting ??= signedIn().finally(() => { connecting = null; }));
async function signedIn(): Promise<SupabaseClient> {
  client ??= createClient(url!, key!, seat ? { auth: { storageKey: `inselidyll-platz-${seat}` } } : undefined);
  const { data } = await client.auth.getSession();
  let user = data.session?.user;
  if (!user) {
    const signed = await client.auth.signInAnonymously();
    if (signed.error?.code === 'anonymous_provider_disabled') throw new ServerError('Der Spielserver lässt noch niemanden ohne Konto mitspielen. Das muss in Supabase eingeschaltet werden.');
    if (signed.error?.status === 429) throw new ServerError('Gerade kommen zu viele neue Personen dazu. Versuche es später noch einmal.');
    if (signed.error || !signed.data.user) throw new Error('Anmeldung fehlgeschlagen');
    user = signed.data.user;
  }
  uid = user.id;
  return client;
}

function localUser() {
  uid ||= sessionStorage.getItem('uid') ?? crypto.randomUUID();
  sessionStorage.setItem('uid', uid);
  return uid;
}

/** Unterschied zwischen Server- und Handyuhr. Die schnellste Antwort misst am genauesten. */
let offset = 0, fastest = Infinity;
export const serverNow = () => Date.now() + offset;

export async function send(req: Request): Promise<RoomView> {
  const sent = Date.now();
  let reply: RoomView | { error: string };
  try {
    if (local) {
      reply = await (await fetch(local, { method: 'POST', headers: { 'x-user': localUser() }, body: JSON.stringify(req) })).json();
    } else {
      const { data, error } = await (await connect()).functions.invoke('game', { body: req });
      if (error) throw error;
      reply = data;
    }
  } catch (e) {
    if (e instanceof ServerError) throw e;
    throw new Error(navigator.onLine ? 'Der Spielserver antwortet gerade nicht. Versuche es gleich noch einmal.' : 'Du bist gerade offline.');
  }
  if ('error' in reply) throw new Error(reply.error);
  const trip = Date.now() - sent;
  if (reply.now && trip <= fastest * 1.5) { fastest = Math.min(fastest, trip); offset = reply.now - (sent + trip / 2); }
  return reply;
}

/** Verlässt den Raum oder löscht ihn für alle. Gibt es ihn nicht mehr, ist das Ziel schon erreicht. */
export async function quitRoom(type: 'leave' | 'close', code: string): Promise<void> {
  try { await send({ type, code }); } catch (e) { if (!/^(Diesen Raum gibt es nicht|Du gehörst nicht|Du hast dieses Spiel)/.test((e as Error).message)) throw e; }
  if (lastRoom() === code) rememberRoom('');
}

/** Meldet jede Änderung des Raums. Zusätzlich wird regelmäßig nachgefragt, falls die Live-Verbindung abreißt. */
export function follow(code: string, onView: (v: RoomView) => void, onGone: (moved: boolean) => void): () => void {
  let stopped = false;
  const refresh = () => { if (!document.hidden) void send({ type: 'get', code }).then((v) => { if (!stopped) onView(v); }).catch((e: Error) => { if (!stopped && /^(Diesen Raum gibt es nicht|Du gehörst nicht)/.test(e.message)) onGone(e.message.startsWith('Du')); }); };
  const timer = setInterval(refresh, local ? 700 : 12_000);
  document.addEventListener('visibilitychange', refresh);
  let leave = () => {};
  if (!local) void connect().then((c) => {
    if (stopped) return;
    const channel = c.channel(`raum-${code}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` }, ({ new: r }) => {
      if (Array.isArray(r.members)) onView({ code, version: r.version, status: r.status, names: r.names, looks: looksOf(r as { names: string[]; looks?: string[] }), bots: botsOf(r.members), game: r.game, me: r.members.indexOf(uid), changed: Date.parse(r.changed) });
      else refresh();
    })
      // Gelöschte Räume meldet die Datenbank nur mit ihrem Code.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rooms' }, ({ old }) => { if (old.code === code) refresh(); })
      .subscribe((status) => { if (status === 'SUBSCRIBED') refresh(); });
    leave = () => void c.removeChannel(channel);
  }).catch(() => {});
  return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); leave(); };
}
