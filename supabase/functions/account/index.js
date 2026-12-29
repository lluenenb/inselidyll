// Vergibt den persönlichen Code eines Profils. Mit dem Code meldet man sich auf einem anderen Gerät als dieselbe Person an.
import { withSupabase } from 'npm:@supabase/server@1.10.0';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** Ohne Schlagseite: Werte über dem größten Vielfachen werden verworfen. */
function letter() {
  for (;;) {
    const n = crypto.getRandomValues(new Uint8Array(1))[0];
    if (n < 256 - (256 % LETTERS.length)) return LETTERS[n % LETTERS.length];
  }
}

/** Muss zu src/online/account.ts passen. */
async function credentials(code) {
  const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { email: `${(await hash(`inselidyll-name-${code}`)).slice(0, 32)}@profil.inselidyll.example`, password: (await hash(`inselidyll-code-${code}`)).slice(0, 48) };
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (_req, ctx) => {
    const uid = ctx.userClaims?.id;
    if (!uid) return Response.json({ error: 'Bitte lade die Seite neu.' }, { status: 401 });
    const code = Array.from({ length: 8 }, letter).join('');
    const { error } = await ctx.supabaseAdmin.auth.admin.updateUserById(uid, { ...(await credentials(code)), email_confirm: true });
    if (error) {
      console.error(error);
      return Response.json({ error: 'Der Code konnte nicht erstellt werden. Versuch es noch einmal.' });
    }
    return Response.json({ code });
  }),
};
