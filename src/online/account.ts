import { loadAlbum, mergeAlbums, saveAlbum, type Memory } from '../ui/album';
import { loadBest, saveBest } from '../ui/storage';
import { connect, forgetName, forgetUser, lastLook, lastName, lastRoom, onlineReady, profileEdited, read, rememberLook, rememberName, rememberRoom, seat, write } from './client';

/** Profil auf mehreren Geräten: Wer den Code eingibt, spielt dort als dieselbe Person weiter. */
const CODE = `inselidyll.code.v1${seat}`;
export const CODE_SIZE = 8;
export const accountReady = onlineReady && !import.meta.env.VITE_LOCAL_SERVER;
export const accountCode = () => (accountReady ? read(CODE) : '');
export const cleanAccountCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_SIZE);
export const prettyCode = (c: string) => (c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);
/** Meldet, dass Profil oder Raum von einem anderen Gerät dazugekommen sind. */
export const SYNCED = 'inselidyll-abgleich';

/** Muss zu supabase/functions/account/index.js passen. */
async function credentials(code: string) {
  const hash = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { email: `${(await hash(`inselidyll-name-${code}`)).slice(0, 32)}@profil.inselidyll.example`, password: (await hash(`inselidyll-code-${code}`)).slice(0, 48) };
}
const unreachable = () => new Error(navigator.onLine ? 'Das hat gerade nicht geklappt. Versuche es gleich noch einmal.' : 'Du bist gerade offline.');

async function signIn(code: string) {
  const db = await connect();
  const { error } = await db.auth.signInWithPassword(await credentials(code));
  if (error?.code === 'invalid_credentials') throw new Error('Diesen Code gibt es nicht. Prüfe ihn noch einmal.');
  if (error?.status === 429) throw new Error('Zu viele Versuche. Warte ein paar Minuten.');
  if (error) throw unreachable();
  write(CODE, code);
}

/** Erstellt den Code für das Profil auf diesem Gerät. Räume und Inseln bleiben, wie sie sind. */
export async function createCode(): Promise<string> {
  const { data, error } = await (await connect()).functions.invoke('account', { body: {} });
  if (error) throw unreachable();
  if (data.error) throw new Error(data.error);
  // Mit dem neuen Code enden alte Anmeldungen, deshalb gleich neu anmelden.
  await signIn(data.code);
  await sync(true);
  return data.code;
}

/** Meldet dieses Gerät mit einem Code an. Inseln, die hier schon liegen, kommen dazu. */
export async function login(code: string): Promise<void> {
  if (lastRoom()) throw new Error(`Du bist hier noch in Raum ${lastRoom()}. Verlasse ihn zuerst im Startmenü.`);
  await signIn(code);
  profileEdited(false);
  await sync();
}

/** Meldet nur dieses Gerät ab. Vorher wird alles gesichert, danach ist das Profil hier leer. */
export async function logout(): Promise<void> {
  await sync();
  await (await connect()).auth.signOut({ scope: 'local' });
  write(CODE, '');
  forgetUser(); forgetName(); rememberRoom('');
  saveAlbum([]); saveBest(0);
}

let running: Promise<void> | null = null, again = false;
/** Gleicht Name, Tier, Rekord und Inseln in beide Richtungen ab. `upload`: Name und Tier von hier gelten. */
export function sync(upload = false): Promise<void> {
  if (!accountCode()) return Promise.resolve();
  if (upload) profileEdited(true);
  if (running) { again = true; return running; }
  running = exchange().finally(() => { running = null; if (again) { again = false; void sync().catch(() => {}); } });
  return running;
}

async function exchange() {
  const db = await connect(), id = (await db.auth.getSession()).data.session?.user.id;
  if (!id) throw unreachable();
  const ok = <T,>({ data, error }: { data: T; error: unknown }) => { if (error) throw unreachable(); return data; };
  const [mine, dates] = await Promise.all([
    db.from('profiles').select('name, look, best').maybeSingle().then(ok),
    db.from('islands').select('date').order('date', { ascending: false }).limit(80).then(ok),
  ]);
  const local = loadAlbum(), here = new Set(local.map((m) => m.date)), there = new Set((dates ?? []).map((d) => d.date as number));
  const missing = [...there].filter((d) => !here.has(d));
  const fetched = missing.length ? (await db.from('islands').select('data').in('date', missing).then(ok) ?? []).map((r) => r.data as Memory) : [];
  const album = mergeAlbums(fetched, loadAlbum());
  saveAlbum(album);
  const fresh = album.filter((m) => !there.has(m.date));
  if (fresh.length) ok(await db.from('islands').upsert(fresh.map((m) => ({ owner: id, date: m.date, data: m })), { onConflict: 'owner,date', ignoreDuplicates: true }));

  if (mine && !profileEdited()) {
    if (mine.name) rememberName(mine.name);
    if (mine.look) rememberLook(mine.look);
  }
  const best = Math.max(loadBest(), mine?.best ?? 0), name = lastName(), look = lastLook();
  if (best > loadBest()) saveBest(best);
  profileEdited(false);
  if (!mine || mine.name !== name || mine.look !== look || mine.best !== best) ok(await db.from('profiles').upsert({ id, name, look, best, changed: new Date().toISOString() }));

  // Läuft auf dem anderen Gerät eine Partie, kann man hier in sie zurück.
  if (!lastRoom()) {
    const rooms = ok(await db.from('rooms').select('code, members, gone:game->left').neq('status', 'over').gte('changed', new Date(Date.now() - 86_400_000).toISOString()).order('changed', { ascending: false }).limit(5)) as { code: string; members: string[]; gone: number[] | null }[] | null;
    const room = rooms?.find((r) => !r.gone?.includes(r.members.indexOf(id)));
    if (room && !lastRoom()) rememberRoom(room.code);
  }
  dispatchEvent(new Event(SYNCED));
}
