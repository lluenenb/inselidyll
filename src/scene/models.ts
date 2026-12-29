import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Stone } from '../engine/landscape';
import { figure } from './figures';

const mat = (color: string, flat = true) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const M = {
  tileA: mat('#bfdc93'), tileB: mat('#b1d388'),  wood: mat('#a9764f', false), woodTop: mat('#e0bd94', false),
  leafA: mat('#7dbd5e', false), leafB: mat('#93cb70', false), blossom: mat('#fff4f6', false), rock: mat('#a7abb9'), rockDark: mat('#9397a8'), snow: mat('#ffffff'),
  water: mat('#79c0e4'), foam: mat('#d3effb', false), lily: mat('#8cc47a'),
  field: mat('#cfd65c'), petal: mat('#ffd22e', false), heart: mat('#e8871e', false), stem: mat('#7fae48'), wall: mat('#fff0e0'), roof: mat('#de7062'), door: mat('#8a5a45'),
  plinth: mat('#e8a79b'), slab: mat('#d97f70'),
};

/** Sechseck mit weicher Kante, Oberkante bei y = height. */
export function hexPrism(radius: number, height: number, bevel = 0.04): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const r = radius - bevel;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, height - 2 * bevel), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  return g.translate(0, 0, bevel).rotateX(-Math.PI / 2);
}

const plain = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
const merge = (...g: THREE.BufferGeometry[]) => mergeGeometries(g.map(plain))!;
const puff = (r: number, x: number, y: number, z: number) => new THREE.SphereGeometry(r, 16, 12).translate(x, y, z);
const roofShape = new THREE.Shape([new THREE.Vector2(-0.3, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0, 0.25)]);

/** Gelbe Blumen: Lage x, z und Größe. Mit `edge` bleibt die Mitte für ein Tier frei. */
const blossoms = (edge: boolean) => {
  const spots: [number, number, number][] = [];
  for (const [n, radius, turn] of edge ? [[13, 0.37, 0]] : [[13, 0.4, 0], [8, 0.235, 0.3], [2, 0.07, 1]]) {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2, wobble = Math.sin(i * 5.3) * 0.025;
      spots.push([Math.cos(a) * (radius + wobble), Math.sin(a) * (radius + wobble), 0.9 + Math.sin(i * 3.1) * 0.18]);
    }
  }
  const height = (i: number) => 0.2 + Math.sin(i * 2.7) * 0.03;
  return {
    petals: merge(...spots.flatMap(([x, z, s], i) => Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * Math.PI * 2 + i;
      return new THREE.SphereGeometry(0.036 * s, 7, 5).scale(1, 0.5, 1).translate(x + Math.cos(a) * 0.042 * s, height(i), z + Math.sin(a) * 0.042 * s);
    }))),
    hearts: merge(...spots.map(([x, z, s], i) => new THREE.SphereGeometry(0.026 * s, 7, 5).translate(x, height(i) + 0.012, z))),
    stems: merge(...spots.map(([x, z], i) => new THREE.CylinderGeometry(0.008, 0.01, height(i) - 0.1, 4).translate(x, (height(i) + 0.1) / 2, z))),
  };
};
const MEADOW = { full: blossoms(false), edge: blossoms(true) };

const G = {
  tile: hexPrism(0.565, 0.16, 0.05),
  trunk: new THREE.CylinderGeometry(0.17, 0.2, 0.36, 12).translate(0, 0.18, 0),
  trunkTop: new THREE.CylinderGeometry(0.135, 0.135, 0.02, 12).translate(0, 0.365, 0),
  crownA: merge(puff(0.29, 0, 0.3, 0), puff(0.2, 0.2, 0.2, 0.1), puff(0.2, -0.17, 0.2, 0.13)),
  crownB: merge(puff(0.19, 0.03, 0.19, -0.22), puff(0.19, -0.1, 0.48, 0.03), puff(0.14, 0.17, 0.4, -0.06)),
  blossom: merge(...Array.from({ length: 9 }, (_, i) => {
    const a = i * 2.4, up = (i % 5) / 5;
    return new THREE.SphereGeometry(0.02, 6, 5).translate(Math.cos(a) * (0.29 - up * 0.1), 0.24 + up * 0.32, Math.sin(a) * (0.29 - up * 0.1));
  })),
  water: hexPrism(0.545, 0.1), field: hexPrism(0.545, 0.12),
  ripples: merge(...[[-0.12, 0.12, 0.13], [0.16, -0.12, 0.1], [0.1, 0.27, 0.07]].map(([x, z, r]) =>
    new THREE.TorusGeometry(r, 0.012, 4, 14, Math.PI * 1.2).rotateX(-Math.PI / 2).translate(x, 0.105, z))),
  lily: new THREE.CylinderGeometry(0.075, 0.075, 0.02, 9, 1, false, 0.4, 5.5).translate(-0.24, 0.11, -0.17),
  link: new THREE.BoxGeometry(0.3, 0.1, 0.45).translate(0, 0.0515, 0),
  taken: new THREE.RingGeometry(0.42, 0.53, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2),
  walls: merge(new THREE.BoxGeometry(0.44, 0.24, 0.4).translate(0, 0.12, 0)),
  roof: merge(new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false }).translate(0, 0.23, -0.25),
    new THREE.BoxGeometry(0.07, 0.16, 0.07).translate(0.14, 0.4, -0.1)),
  door: merge(new THREE.BoxGeometry(0.1, 0.15, 0.02).translate(0.08, 0.075, 0.205), new THREE.BoxGeometry(0.09, 0.08, 0.02).translate(-0.1, 0.13, 0.205)),
  plinth: hexPrism(0.42, 0.06, 0.02), slab: hexPrism(0.47, 0.17, 0.035),
  hit: new THREE.CylinderGeometry(0.56, 0.56, 1, 6).translate(0, 0.5, 0),
};

const HEIGHT: Record<Stone, number> = { wood: 0.36, leaf: 0.6, rock: 0.36, water: 0.1, field: 0.3, house: 0.48 };
/** Rot direkt am Boden ist noch kein Haus, sondern nur eine flache Platte. */
const rise = (s: Stone, level: number) => (s === 'house' && level === 0 ? 0.17 : HEIGHT[s]);
export const stackHeight = (s: Stone[]) => s.reduce((h, x, i) => h + rise(x, i), 0);

const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};

const rockCache = new Map<string, THREE.BufferGeometry>();
function rock(level: number, peak: boolean) {
  const key = `${level}${peak}`;
  let g = rockCache.get(key);
  if (!g) {
    const bottom = [0.48, 0.37, 0.26][level];
    g = new THREE.CylinderGeometry(peak ? 0.06 : [0.38, 0.27, 0.2][level], bottom, peak ? 0.46 : 0.36, 7).rotateY(level * 0.6).translate(0, peak ? 0.23 : 0.18, 0);
    rockCache.set(key, g);
  }
  return g;
}
const snow = new THREE.CylinderGeometry(0.055, 0.17, 0.22, 7).rotateY(1.2).translate(0, 0.365, 0);

/** Modell eines Steins auf einer Ebene. `peak` macht den obersten grauen Stein zur Bergspitze. */
export function stoneModel(stone: Stone, level: number, isTop: boolean, occupied = false): THREE.Group {
  const g = new THREE.Group();
  switch (stone) {
    case 'wood': g.add(mesh(G.trunk, M.wood), mesh(G.trunkTop, M.woodTop)); break;
    case 'leaf': {
      g.add(mesh(G.crownA, M.leafA), mesh(G.crownB, M.leafB), mesh(G.blossom, M.blossom));
      g.scale.setScalar(level === 0 ? 0.85 : 1.1);
      if (level) g.position.y = -0.08;
      break;
    }
    case 'rock':
      g.add(mesh(rock(level, isTop), level % 2 ? M.rockDark : M.rock));
      if (isTop && level === 2) g.add(mesh(snow, M.snow));
      break;
    case 'water': g.add(mesh(G.water, M.water), mesh(G.ripples, M.foam), mesh(G.lily, M.lily)); break;
    case 'field': {
      const b = occupied ? MEADOW.edge : MEADOW.full;
      g.add(mesh(G.field, M.field), mesh(b.petals, M.petal), mesh(b.hearts, M.heart), mesh(b.stems, M.stem));
      break;
    }
    case 'house':
      if (level === 0) { g.add(mesh(G.slab, M.slab)); break; }
      g.add(mesh(G.plinth, M.plinth));
      for (const o of [mesh(G.walls, M.wall), mesh(G.roof, M.roof), mesh(G.door, M.door)]) { o.position.y = 0.05; g.add(o); }
      break;
  }
  const holder = new THREE.Group();
  holder.add(g);
  return holder;
}

/** Sockel in Rot, Braun und Grau: auf Tierkarten das Zeichen für „jeder der drei Untergründe“. */
const STRIPES = 12;
const stripe = new THREE.CylinderGeometry(0.4, 0.47, 0.36, 1, 1, false, 0, (Math.PI * 2) / STRIPES).translate(0, 0.18, 0);
const stripeMats = [mat('#e0685a'), mat('#8f5f3c'), mat('#a3a7b4')];
function stripedBase(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < STRIPES; i++) { const m = mesh(stripe, stripeMats[i % 3]); m.rotation.y = (i * Math.PI * 2) / STRIPES; g.add(m); }
  return g;
}

/** Mit `anyBase` steht ein Haus auf dem gestreiften Sockel statt auf einem bestimmten Stein. */
export function stackModel(stack: Stone[], turn = 0, occupied = false, anyBase = false): THREE.Group {
  const g = new THREE.Group();
  let y = 0;
  stack.forEach((s, i) => {
    const m = anyBase && i === 0 && stack[1] === 'house' ? stripedBase() : stoneModel(s, i, i === stack.length - 1, occupied);
    m.position.y = y;
    if (s !== 'water' && s !== 'field') m.rotation.y = turn;
    g.add(m);
    y += rise(s, i);
  });
  return g;
}

/** Verbindet zwei benachbarte Wasserfelder zu einem Bach. */
export const riverLink = () => { const m = mesh(G.link, M.water); m.castShadow = false; return m; };

/** Abends leuchten Fenster und Türen. */
export const setLampGlow = (v: number) => { M.door.emissive.set('#ffb43c'); M.door.emissiveIntensity = v * 1.3; };
export const lampGlow = () => M.door.emissiveIntensity / 1.3;

export const tileModel = (i = 0) => { const m = mesh(G.tile, i % 2 ? M.tileA : M.tileB); m.castShadow = false; m.position.y = -0.16; return m; };
export const hitModel = () => new THREE.Mesh(G.hit, new THREE.MeshBasicMaterial({ visible: false }));

/** Höhe, auf der ein Tier steht. */
function perch(stack: Stone[]): number {
  const h = stackHeight(stack);
  switch (stack[stack.length - 1]) {
    case 'water': return 0.1;
    case 'field': return 0.12;
    case 'rock': return h + 0.06;
    case 'leaf': return h - 0.02;
    default: return h + 0.01;
  }
}

const takenMaterial = new THREE.MeshBasicMaterial({ color: '#ff9f4a' });

/** Stapel mit Tier: orange umrandetes Feld und Figur. Die Figur heißt `figure`, der Rand `taken`. */
export function occupiedModel(stack: Stone[], animalId: string, turn = 0, anyBase = false): THREE.Group {
  const g = stackModel(stack, turn, true, anyBase);
  const ring = new THREE.Mesh(G.taken, takenMaterial);
  ring.name = 'taken';
  ring.position.y = stack[0] === 'water' ? 0.112 : stack[0] === 'field' ? 0.132 : 0.02;
  const f = figure(animalId);
  f.name = 'figure';
  f.position.y = perch(stack);
  g.add(ring, f);
  return g;
}

export function addLights(scene: THREE.Scene, reach: number) {
  scene.add(new THREE.HemisphereLight('#fdf6ff', '#c8c39a', 2.1));
  const sun = new THREE.DirectionalLight('#ffe9c9', 2.3);
  sun.position.set(-5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 22 });
  scene.add(sun);
}
