import { hasWebGL } from './webgl';
import * as THREE from 'three';
import { animal, type AnimalCard, type PatternCell } from '../engine/animals';
import { center } from '../engine/board';
import type { Stone } from '../engine/landscape';
import { figure } from './figures';
import { addLights, lampGlow, occupiedModel, setLampGlow, stackModel, stoneModel, tileModel } from './models';

const VIEW = new THREE.Vector3(0.1, 0.8, 1).normalize();

function stones({ kind, height = 1 }: PatternCell): Stone[] {
  switch (kind) {
    case 'tree': return [...Array<Stone>(height - 1).fill('wood'), 'leaf'];
    case 'mountain': return Array<Stone>(height).fill('rock');
    case 'building': return ['rock', 'house'];
    default: return [kind];
  }
}

function habitat(card: AnimalCard): THREE.Group {
  const land = new THREE.Group();
  card.pattern.forEach((p, i) => {
    const { x, z } = center(p);
    const cell = new THREE.Group();
    cell.position.set(x, 0, z);
    cell.add(tileModel(), i === 0 ? occupiedModel(stones(p), card.id, 0.5) : stackModel(stones(p), 0.5 + i));
    land.add(cell);
  });
  return land;
}

/** Lebensraum hochkant für schmale Knöpfe: schräg hintereinander, Niedriges vorn, damit nichts verdeckt wird. */
function portrait(card: AnimalCard): THREE.Group {
  const land = habitat(card), rise = (p: PatternCell) => (p.kind === 'building' ? 2 : p.kind === 'tree' || p.kind === 'mountain' ? p.height ?? 1 : 0.2);
  const [anchor, ...rest] = card.pattern;
  // Dreiecke stehen auf der Kante, Paare und Linien laufen schräg nach hinten.
  let turn = 2.62;
  if (rest.length < 3 && (rest.length < 2 || rest.every((p) => p.r === 0) || rest.some((p) => p.q < 0))) {
    const far = rest.reduce((a, b) => (rise(b) > rise(a) ? b : a));
    turn = (rise(far) > rise(anchor) ? far.q : -rest[0].q) > 0 ? 1.12 : -2.02;
  }
  land.rotation.y = turn;
  land.traverse((o) => { if (o.name === 'figure') o.rotation.y = -turn; });
  return land;
}

/** Zeichnet ein Modell formatfüllend auf durchsichtigem Grund. */
function render(renderer: THREE.WebGLRenderer, model: THREE.Object3D, w: number, h: number, view = VIEW): string {
  const scene = new THREE.Scene();
  addLights(scene, 2.6);
  scene.add(model);
  model.updateMatrixWorld(true);
  // Ausschnitt aus allen Eckpunkten in Kamerarichtung, damit nichts abgeschnitten wird.
  const camera = new THREE.OrthographicCamera();
  camera.position.copy(view).multiplyScalar(12);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const box = new THREE.Box3(), v = new THREE.Vector3();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  });
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const half = Math.max(s.y / 2, (s.x / 2) * (h / w)) * 1.08;
  Object.assign(camera, { left: c.x - (half * w) / h, right: c.x + (half * w) / h, top: c.y + half, bottom: c.y - half, near: 1, far: 30 });
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/webp', 0.9);
}

/** Ohne 3D-Grafik: ein leeres Bild, die Namen stehen im Text daneben. */
const PLAIN = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
let renderer: THREE.WebGLRenderer | null = null;
const images = new Map<string, string>();

/** Jedes Bild entsteht beim ersten Gebrauch aus denselben 3D-Modellen wie die Insel. */
function picture(key: string, model: () => THREE.Object3D, w: number, h: number, view?: THREE.Vector3): string {
  if (!hasWebGL) return PLAIN;
  let src = images.get(key);
  if (!src) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    const glow = lampGlow();
    setLampGlow(0);
    src = render(renderer, model(), w, h, view);
    setLampGlow(glow);
    images.set(key, src);
  }
  return src;
}

const houseIcon = () => { const m = stoneModel('house', 1, true); m.rotation.y = 0.5; return m; };
const STEEP = new THREE.Vector3(0.12, 1, 1).normalize();
export const cardImage = (id: string) => picture(`karte-${id}`, () => habitat(animal(id)), 480, 320);
export const habitatImage = (id: string) => picture(`raum-${id}`, () => portrait(animal(id)), 210, 280, STEEP);
export const animalImage = (id: string) => picture(`tier-${id}`, () => figure(id), 168, 168);
/** Größeres Bild für die Siegerehrung. */
export const heroImage = (id: string) => picture(`held-${id}`, () => figure(id), 340, 340);
export const stoneImage = (s: Stone) => picture(`stein-${s}`, () => s === 'house' ? houseIcon() : stackModel([s], 0.5), 160, 144);
