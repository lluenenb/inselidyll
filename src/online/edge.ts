// Quelle der Supabase Edge Function. "npm run build:function" bündelt sie nach supabase/functions/game/index.js.
// @ts-expect-error Wird erst von der Edge-Laufzeit geladen.
import { withSupabase } from 'npm:@supabase/server@1.10.0';
import { handle, PlayError, publicGame, type Room, type Store } from './server';

interface Reply { data: any; error: { message: string } | null }
interface Admin {
  from(table: string): any;
  rpc(name: string, args: object): PromiseLike<Reply>;
}

function store(db: Admin): Store {
  const ok = ({ data, error }: Reply) => { if (error) throw new Error(error.message); return data; };
  return {
    async load(code) {
      const row = ok(await db.from('rooms').select('*, room_secrets(bag, deck)').eq('code', code).maybeSingle());
      if (!row) return null;
      const { version, status, names, looks, members, room_secrets: s } = row;
      const secret = Array.isArray(s) ? s[0] : s;
      return { code, version, status, names, looks, members, changed: Date.parse(row.changed), game: row.game && { ...row.game, bag: secret.bag, deck: secret.deck } } as Room;
    },
    insert: async (r) => ok(await db.rpc('open_room', { p_code: r.code, p_name: r.names[0], p_host: r.members[0], p_look: r.looks[0] })),
    save: async (r, expected) => ok(await db.rpc('save_room', {
      p_code: r.code, p_expected: expected, p_status: r.status, p_names: r.names, p_looks: r.looks, p_members: r.members,
      p_game: publicGame(r.game), p_bag: r.game?.bag ?? null, p_deck: r.game?.deck ?? null,
    })),
    remove: async (code) => { ok(await db.from('rooms').delete().eq('code', code)); },
    async recentRooms(uid) {
      const { count, error } = await db.from('rooms').select('code', { count: 'exact', head: true }).eq('host', uid).gte('created', new Date(Date.now() - 3_600_000).toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  };
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req: globalThis.Request, ctx: { supabaseAdmin: Admin; userClaims?: { id: string } }) => {
    const uid = ctx.userClaims?.id;
    if (!uid) return Response.json({ error: 'Bitte lade die Seite neu.' }, { status: 401 });
    try {
      return Response.json(await handle(store(ctx.supabaseAdmin), uid, await req.json()));
    } catch (e) {
      // Spielfehler kommen als normale Antwort, damit die Meldung im Browser lesbar bleibt.
      if (e instanceof PlayError) return Response.json({ error: e.message });
      console.error(e);
      return Response.json({ error: 'Der Server hatte ein Problem. Versuch es noch einmal.' });
    }
  }),
};
