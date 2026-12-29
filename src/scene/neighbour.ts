import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { center, HEXES, NEIGHBORS } from '../engine/board';
import type { Cell } from '../engine/landscape';
import { meadowModel } from './environment';
import { occupiedModel, riverLink, stackModel, tileModel } from './models';

/** Alle Inseln eines Tisches: wem sie gehören und wie sie gerade aussehen. */
export interface Archipelago { islands: Cell[][]; names: string[]; at: number }
export interface Place { x: number; z: number; turn: number; scale: number }

const SPOTS = HEXES.map(center);

/** Nachbarn sind kleiner gezeichnet, dann passen sie auch auf dem Handy ins Bild. */
export const SMALL = 0.55;
/** Plätze hinter der eigenen Insel, reihum. */
const SEATS: Record<number, [number, number][]> = {
  2: [[0.6, -8.2]],
  3: [[3.5, -7.7], [-3.5, -7.7]],
  4: [[4.2, -6.5], [0.2, -10.9], [-4.2, -6.5]],
  5: [[4.4, -6.2], [2.7, -11.2], [-2.7, -11.2], [-4.4, -6.2]],
};
/** Platz der Insel `i`, wenn `at` in der Mitte liegt. Jede schaut nach außen, wie an einem runden Tisch. */
export function placeAround(i: number, at: number, n: number): Place {
  const step = (((i - at) % n) + n) % n, [x, z] = SEATS[n][step - 1];
  return { x, z, turn: (step * Math.PI * 2) / n, scale: SMALL };
}

/** Fasst alles Unbewegliche nach Material zusammen, damit auch vier Nachbarinseln schnell gezeichnet sind. */
function bake(model: THREE.Object3D): THREE.Mesh[] {
  model.updateMatrixWorld(true);
  const parts = new Map<string, { material: THREE.Material; shadow: boolean; list: THREE.BufferGeometry[] }>();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = o.material as THREE.Material, key = material.uuid + o.castShadow;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as THREE.BufferGeometry;
    g.deleteAttribute('uv');
    g.applyMatrix4(o.matrixWorld);
    const part = parts.get(key) ?? { material, shadow: o.castShadow, list: [] };
    part.list.push(g);
    parts.set(key, part);
  });
  return [...parts.values()].map(({ material, shadow, list }) => {
    const m = new THREE.Mesh(mergeGeometries(list)!, material);
    list.forEach((g) => g.dispose());
    m.castShadow = shadow;
    m.receiveShadow = !(material instanceof THREE.MeshBasicMaterial);
    return m;
  });
}

function label(name: string) {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 112 }), x = c.getContext('2d')!;
  const material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false });
  const font = '600 58px "Fredoka Variable", sans-serif';
  const draw = () => {
    x.clearRect(0, 0, 512, 112);
    x.font = font;
    const w = Math.min(500, x.measureText(name).width + 64);
    x.fillStyle = '#fffaf0c4'; x.beginPath(); x.roundRect(256 - w / 2, 6, w, 100, 50); x.fill();
    x.fillStyle = '#2f6343'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 60, 440);
    material.map!.colorSpace = THREE.SRGBColorSpace;
    material.map!.needsUpdate = true;
  };
  draw();
  void document.fonts.load(font, name).then(draw, () => {});
  const s = new THREE.Sprite(material);
  s.scale.set(2.35, 0.515, 1);
  s.renderOrder = 5;
  return s;
}

/** Insel einer Mitspielerin im Hintergrund. Sie sieht aus wie die eigene, lässt sich aber nicht bebauen. */
export class Neighbour {
  readonly root = new THREE.Group();
  readonly tag: THREE.Sprite;
  private land: THREE.Mesh[] = [];
  private figures: THREE.Object3D[] = [];
  private key = '';

  constructor(ground: THREE.Object3D, name: string) {
    this.tag = label(name);
    this.root.add(ground);
  }

  get spot(): Place { const { position: p, rotation, scale } = this.root; return { x: p.x, z: p.z, turn: rotation.y, scale: scale.x }; }
  place({ x, z, turn, scale }: Place) { this.root.position.set(x, 0.61 * (scale - 1), z); this.root.rotation.y = turn; this.root.scale.setScalar(scale); }

  update(cells: Cell[]) {
    const key = JSON.stringify(cells);
    if (key === this.key) return false;
    this.key = key;
    this.clear();
    const model = new THREE.Group();
    cells.forEach((cell, i) => {
      const spot = new THREE.Group(), turn = (i * 2.4) % 6.28;
      spot.position.set(SPOTS[i].x, 0, SPOTS[i].z);
      spot.add(tileModel(i));
      if (!cell.stack.length) spot.add(meadowModel(i));
      else {
        const stack = cell.animal ? occupiedModel(cell.stack, cell.animal, turn) : stackModel(cell.stack, turn), figure = stack.getObjectByName('figure');
        if (figure) {
          figure.removeFromParent();
          figure.position.set(SPOTS[i].x, figure.position.y, SPOTS[i].z);
          this.figures.push(figure);
        }
        spot.add(stack);
      }
      NEIGHBORS[i].forEach((n) => {
        if (n < i || cell.stack[0] !== 'water' || cells[n].stack[0] !== 'water') return;
        const a = SPOTS[i], b = SPOTS[n], link = riverLink();
        link.position.set((b.x - a.x) / 2, 0, (b.z - a.z) / 2);
        link.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        spot.add(link);
      });
      model.add(spot);
    });
    this.land = bake(model);
    this.root.add(...this.land, ...this.figures);
    return true;
  }

  /** Tiere schauen immer zur Kamera, das Schild steht am Ufer vor ihr. */
  face(angle: number) {
    const { x, z, scale } = this.spot, far = 4.4 * scale;
    this.tag.position.set(x + Math.sin(angle) * far, 0.35, z + Math.cos(angle) * far);
    for (const f of this.figures) f.rotation.y = angle - this.root.rotation.y;
  }

  private clear() {
    for (const m of this.land) { m.removeFromParent(); m.geometry.dispose(); }
    for (const f of this.figures) f.removeFromParent();
    this.land = []; this.figures = [];
  }
  dispose() {
    this.clear();
    this.root.removeFromParent();
    this.tag.removeFromParent();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
  }
}
