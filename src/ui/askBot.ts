import type { Action, Game } from '../engine/game';
import { levelTurn, type Level } from '../engine/levels';

const waiting = new Map<number, { answer: (a: Action[]) => void; here: () => Action[] }>();
let worker: Worker | null | undefined, last = 0;

/** Ohne Hintergrund-Rechner (sehr alte Browser, Einzeldatei) wird einfach hier gerechnet. */
function giveUp() {
  worker?.terminate();
  worker = null;
  for (const [id, w] of waiting) { waiting.delete(id); w.answer(w.here()); }
}

/** Zug eines Computergegners. `ms`: So lange darf „Meister“ vorausdenken. */
export function askBot(game: Game, who: number, level: Level, ms?: number): Promise<Action[]> {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('./botWorker.ts', import.meta.url), { type: 'module' });
      worker.onerror = giveUp;
      worker.onmessage = ({ data }: MessageEvent<{ id: number; actions: Action[] }>) => { waiting.get(data.id)?.answer(data.actions); waiting.delete(data.id); };
    } catch { worker = null; }
  }
  const here = () => levelTurn(game, who, level, Math.random, ms);
  if (!worker) return Promise.resolve().then(here);
  return new Promise((answer) => { waiting.set(++last, { answer, here }); worker!.postMessage({ id: last, game, who, level, ms }); });
}
