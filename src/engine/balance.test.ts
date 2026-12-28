import { it } from 'vitest';
import { botTurn } from './bot';
import { ANIMALS } from './animals';
import { apply, newGame, score } from './game';
it.runIf(!!process.env.SIM)('Balance', () => {
  const totals: number[] = [], rounds: number[] = []; const use: Record<string, number[]> = {}; const land: Record<string, number> = {};
  const N = Number(process.env.SIM);
  for (let s = 0; s < N; s++) {
    let g = newGame(1, 1000 + s), r = 0;
    while (!g.over) { for (const a of botTurn(g, 0)!) g = apply(g, 0, a)!; r++; }
    const sc = score(g.players[0]); totals.push(sc.total); rounds.push(r);
    for (const [k, v] of Object.entries({ ...sc.land, animals: sc.animals })) land[k] = (land[k] ?? 0) + v / N;
    for (const c of g.players[0].cards) (use[c.id] ??= []).push(c.placed);
  }
  totals.sort((a, b) => a - b);
  console.log('Quantile', [0, .1, .25, .5, .75, .9, 1].map((q) => totals[Math.min(N - 1, Math.floor(q * N))]), 'Runden', Math.min(...rounds), Math.max(...rounds), rounds.reduce((a, b) => a + b) / N);
  console.log(land);
  for (const a of ANIMALS) { const u = use[a.id] ?? []; console.log(a.name, 'genommen', u.length, 'Ø', (u.reduce((x, y) => x + y, 0) / (u.length || 1)).toFixed(2), 'von', a.points.length); }
}, 600000);
