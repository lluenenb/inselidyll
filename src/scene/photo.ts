import { animal } from '../engine/animals';
import { score, type Player } from '../engine/game';
import type { Cell } from '../engine/landscape';
import { BoardScene, type Insets } from './BoardScene';
import { animalImage } from './cardArt';
import { lampGlow, setLampGlow } from './models';

const W = 1200, H = 1500, PANEL = 300;
const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });

/** Zeichnet die Insel mit Himmel und Meer in die Fläche. */
export function paint(x: CanvasRenderingContext2D, scene: BoardScene, host: HTMLElement, cells: Cell[], time: number, w: number, h: number, insets: Insets) {
  const view = scene.still(cells, time, insets, 2);
  const [sky, haze] = host.style.background.match(/rgba?\([^)]*\)/g) ?? ['#a9d8e2', '#dff0e8'], g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sky); g.addColorStop(0.45, haze);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.drawImage(view, 0, 0, w, h);
}

/** Nur die Insel, in voller Bildgröße. */
function drawIsland(x: CanvasRenderingContext2D, player: Player, time: number) {
  const host = document.createElement('div'), glow = lampGlow();
  Object.assign(host.style, { position: 'fixed', left: '-5000px', top: '0', width: `${W / 2}px`, height: `${H / 2}px` });
  document.body.append(host);
  const scene = new BoardScene(host, true); // mit etwas mehr Meer ringsum
  try { paint(x, scene, host, player.cells, time, W, H, { top: 78, right: 0, bottom: PANEL / 2 + 22 }); } finally { scene.dispose(); host.remove(); setLampGlow(glow); }
}

/** Postkarte der Insel mit Punkten und Bewohnern als JPEG. */
export async function islandPhoto({ player, title, date, time }: { player: Player; title: string; date: Date; time: number }): Promise<Blob> {
  const display = '"Fredoka Variable", sans-serif', text = '"Nunito Variable", sans-serif';
  await Promise.all([document.fonts.load(`600 90px ${display}`), document.fonts.load(`700 34px ${text}`)]).catch(() => {});
  const lodgers = player.cards.filter((c) => c.placed).sort((a, b) => b.placed - a.placed);
  const faces = await Promise.all(lodgers.map((c) => load(animalImage(c.id))));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = canvas.getContext('2d')!;
  drawIsland(x, player, time);

  x.textAlign = 'center';
  let size = 92;
  do x.font = `600 ${size}px ${display}`; while (x.measureText(title).width > W - 140 && (size -= 4) > 40);
  x.lineJoin = 'round'; x.lineWidth = 18; x.strokeStyle = '#fffaf0e0'; x.strokeText(title, W / 2, 142);
  x.fillStyle = '#2f6343'; x.fillText(title, W / 2, 142);

  const top = H - PANEL - 44;
  x.save(); x.shadowColor = '#24305040'; x.shadowBlur = 34; x.shadowOffsetY = 10; x.fillStyle = '#fffaf0f4'; x.beginPath(); x.roundRect(44, top, W - 88, PANEL, 62); x.fill(); x.restore();
  const { total } = score(player), left = 214;
  x.fillStyle = '#ad4a10'; x.font = `600 132px ${display}`; x.fillText(String(total), left, top + 150);
  x.fillStyle = '#243f3a'; x.font = `600 38px ${display}`; x.fillText(total === 1 ? 'Punkt' : 'Punkte', left, top + 202);
  x.fillStyle = '#e3d8bd'; x.fillRect(388, top + 44, 4, PANEL - 128);

  // Bewohner, höchstens zwei Reihen
  const room = W - 88 - 390, perRow = faces.length > 5 ? Math.ceil(faces.length / 2) : Math.max(1, faces.length), rows = Math.ceil(faces.length / perRow);
  const cell = Math.min(150, room / perRow), high = rows > 1 ? 94 : 150;
  faces.forEach((f, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, faces.length - row * perRow);
    const cx = 410 + room / 2 + ((i % perRow) - (inRow - 1) / 2) * cell, cy = top + 28 + row * high + high / 2;
    const s = Math.min((cell - 16) / f.width, (high - 10) / f.height);
    x.drawImage(f, cx - (f.width * s) / 2, cy - (f.height * s) / 2, f.width * s, f.height * s);
    const { placed, id } = lodgers[i];
    if (placed < 2) return;
    const bx = cx + cell * 0.32, by = cy + high * 0.3;
    x.fillStyle = placed >= animal(id).points.length ? '#ad4a10' : '#3f7a52'; x.beginPath(); x.arc(bx, by, 21, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = `800 26px ${text}`; x.fillText(`${placed}×`, bx, by + 9);
  });
  if (!faces.length) { x.fillStyle = '#5d6f66'; x.font = `600 36px ${text}`; x.fillText('Noch wohnt hier niemand.', 410 + room / 2, top + 130); }
  x.fillStyle = '#5d6f66'; x.font = `700 32px ${text}`;
  x.fillText(`Inselidyll · ${date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, top + PANEL - 32);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Bild fehlgeschlagen'))), 'image/jpeg', 0.92));
}
