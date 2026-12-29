import type { Cell } from '../engine/landscape';
import { BoardScene } from './BoardScene';
import { lampGlow, setLampGlow } from './models';
import { paint } from './photo';

const W = 360, H = 300, REST = 2500;
const done = new Map<string, Promise<string>>();
const queue: (() => void)[] = [];
let studio: { host: HTMLElement; scene: BoardScene } | null = null, busy = false, rest = 0;

function open() {
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: '-5000px', top: '0', width: `${W / 2}px`, height: `${H / 2}px` });
  document.body.append(host);
  return { host, scene: new BoardScene(host, true) };
}
function shut() { studio?.scene.dispose(); studio?.host.remove(); studio = null; }

/** Ein Bild nach dem anderen, dazwischen bleibt die Seite bedienbar. */
function next() {
  const job = queue.shift();
  if (!job) { busy = false; rest = window.setTimeout(shut, REST); return; }
  job();
  setTimeout(next, 16);
}

/** Kleines Bild einer Insel. Alle Bilder teilen sich eine 3D-Szene und werden nur einmal gerechnet. */
export function islandThumb(cells: Cell[]): Promise<string> {
  const key = JSON.stringify(cells), old = done.get(key);
  if (old) return old;
  const made = new Promise<string>((ok, fail) => queue.push(() => {
    const glow = lampGlow();
    try {
      studio ??= open();
      const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
      paint(canvas.getContext('2d')!, studio.scene, studio.host, cells, 0.4, W, H, { top: 6, right: 0, bottom: 2 });
      ok(canvas.toDataURL('image/jpeg', 0.85));
    } catch (e) { done.delete(key); fail(e); } finally { setLampGlow(glow); }
  }));
  done.set(key, made);
  clearTimeout(rest);
  if (!busy) { busy = true; setTimeout(next, 40); }
  return made;
}
