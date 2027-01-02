import type { Game } from '../engine/game';
import { levelTurn, type Level } from '../engine/levels';

/** Denkt im Hintergrund, damit Insel und Knöpfe flüssig bleiben. */
addEventListener('message', ({ data }: MessageEvent<{ id: number; game: Game; who: number; level: Level; ms?: number }>) => {
  postMessage({ id: data.id, actions: levelTurn(data.game, data.who, data.level, Math.random, data.ms) });
});
