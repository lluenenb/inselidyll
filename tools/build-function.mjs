// Baut den Spielserver. Die Kartentexte braucht er nicht, das hält die Datei klein.
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

await build({
  entryPoints: ['src/online/edge.ts'], outfile: 'supabase/functions/game/index.js', bundle: true, minify: true, format: 'esm', external: ['npm:*'], charset: 'utf8',
  plugins: [{ name: 'ohne-texte', setup: (b) => b.onLoad({ filter: /engine\/animals\.ts$/ }, async ({ path }) => ({ loader: 'ts', contents: (await readFile(path, 'utf8')).replace(/name: '[^']*', (habitat: '[^']*', )?/g, '') })) }],
});
