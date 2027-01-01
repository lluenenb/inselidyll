import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Land, Stone } from '../engine/landscape';
import { figure } from './figures';

const mat = (color: string, flat = true) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const M = {
  tileA: mat('#bfdc93'), tileB: mat('#b1d388'),  wood: mat('#a9764f', false), woodTop: mat('#e0bd94', false),
  leafA: mat('#7dbd5e', false), leafB: mat('#93cb70', false), blossom: mat('#fff4f6', false), rock: mat('#a7abb9'), rockDark: mat('#9397a8'), snow: mat('#ffffff'),
  water: mat('#79c0e4'), foam: mat('#d3effb', false), lily: mat('#8cc47a'),
  field: mat('#cfd65c'), petal: mat('#ffd22e', false), heart: mat('#e8871e', false), stem: mat('#7fae48'), wall: mat('#fff0e0'), roof: mat('#de7062'), door: mat('#8a5a45'),
  plinth: mat('#e8a79b'), slab: mat('#d97f70'),
};

/** Landschaft: Sie ändert nur das Aussehen. Die Farbe jeder Steinart bleibt verwandt, damit man Tierkarten sofort erkennt. */
export let land: Land = 'wiese';
const LOOK: Record<Land, Partial<Record<keyof typeof M, string>>> = {
  wiese: {},
  winter: { tileA: '#f1f6fa', tileB: '#e0eaf3', wood: '#8f6a4c', woodTop: '#f6fafd', leafA: '#4f9468', leafB: '#63a878', rock: '#9aa3b6', rockDark: '#8790a5', water: '#8fd0ea', foam: '#eefaff',
    field: '#d9cf74', petal: '#ffd42a', heart: '#f09a22', stem: '#6f9c52', wall: '#f7e3cf', roof: '#d2554b', plinth: '#d98a80', slab: '#cc6459' },
  strand: { tileA: '#f4e0b0', tileB: '#ecd39c', wood: '#b98a5c', woodTop: '#dcb98a', leafA: '#58ad58', leafB: '#7cc564', rock: '#b3aca8', rockDark: '#a0989a', water: '#3fc8cf', foam: '#e6fffb',
    field: '#d6d06a', petal: '#ffcf1f', heart: '#ef5d6c', stem: '#6fa850', wall: '#fffaf0', roof: '#e8604f', door: '#3f8f96', plinth: '#e6c08e', slab: '#e2705c' },
  magie: { tileA: '#b9a5e0', tileB: '#a893d6', wood: '#d9c2b4', woodTop: '#efe0d4', leafA: '#3fb58c', leafB: '#5fd0a2', blossom: '#f4fff0', rock: '#a3a4cc', rockDark: '#8e8fbd', water: '#5aa9f0', foam: '#d8f4ff', lily: '#f2a0dc',
    field: '#c9c05a', petal: '#ffe14a', heart: '#fffbe0', stem: '#7fb070', wall: '#f5e6f2', roof: '#d8486a', door: '#6a4a86', plinth: '#d88fae', slab: '#cf5f7c' },
};
const PLAIN_LOOK = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, `#${m.color.getHexString()}`]));
export function setLand(to: Land) {
  if (to === land) return;
  land = to;
  for (const [k, m] of Object.entries(M)) m.color.set(LOOK[to][k as keyof typeof M] ?? PLAIN_LOOK[k]);
}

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

/** Teile für Winter und Strand. */
const fir = (r: number, h: number, y: number, seg = 9) => new THREE.ConeGeometry(r, h, seg).translate(0, y + h / 2, 0);
const roofCover = (() => {
  const s = new THREE.Shape([[-0.25, 0.035], [-0.2, 0.125], [0, 0.3], [0.2, 0.125], [0.25, 0.035], [0.13, 0.13], [0, 0.245], [-0.13, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.47, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).translate(0, 0.235, -0.235);
})();
/** Palmwedel: ein gebogenes, zugespitztes Blatt mit geknickter Mitte. */
function frond(turn: number, length: number, lift: number, y: number) {
  const n = 7, v: number[] = [], at = (t: number) => [length * (t * 0.95), y + lift * Math.sin(t * 2.35) - 0.16 * t * t] as const;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i / n), [x1, y1] = at((i + 1) / n), w = (t: number) => 0.105 * Math.sin(Math.PI * (0.13 + 0.87 * t)) + 0.008, a = w(i / n), b = w((i + 1) / n);
    for (const s of [1, -1]) {
      const q = [[x0, y0, 0], [x1, y1, 0], [x1, y1 - b * 0.5, s * b], [x0, y0 - a * 0.5, s * a]];
      for (const k of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) v.push(...q[k]);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g.rotateY(turn);
}
const star = (r: number) => {
  const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, d = i % 2 ? r * 0.45 : r; return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d); }));
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }).rotateX(-Math.PI / 2);
};
const ringOf = <T,>(n: number, f: (a: number, i: number) => T) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));
const gleam = (c: string, e: string, k: number, flat = true) => new THREE.MeshLambertMaterial({ color: c, emissive: e, emissiveIntensity: k, flatShading: flat });
const X = {
  crystal: gleam('#c9b8ff', '#8f7bff', 0.35), crystalB: gleam('#9be8ff', '#4fc8f0', 0.35), sparkle: gleam('#ffffff', '#fff3b0', 0.8, false), spots: gleam('#f6fff2', '#c8ffe0', 0.25, false), gill: mat('#f3e6dc', false),
  ice: mat('#ffffff', false), starfish: mat('#ff8f6b', false), coconut: mat('#8a5a3a', false), stripe: mat('#e8604f'), frondA: new THREE.MeshLambertMaterial({ color: '#4fa656', side: THREE.DoubleSide, flatShading: true }), frondB: new THREE.MeshLambertMaterial({ color: '#7cc862', side: THREE.DoubleSide, flatShading: true }),
};
const T = {
  firGreen: merge(fir(0.37, 0.3, 0.02), fir(0.3, 0.28, 0.19), fir(0.21, 0.25, 0.36)),
  firStem: new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8).translate(0, 0.03, 0),
  firSnow: merge(...([[0.37, 0.3, 0.02], [0.3, 0.28, 0.19], [0.21, 0.25, 0.36]] as const).map(([r, h, y], k) => {
    const top = k === 2 ? 1 : 0.62; // Schnee liegt außen auf jeder Etage
    return new THREE.CylinderGeometry(r * (1 - top) * 0.02 + 0.004, r * (k === 2 ? 0.62 : 0.72), h * (k === 2 ? 0.62 : 0.7), 9).translate(0, y + h * (k === 2 ? 0.72 : 0.68), 0);
  })),
  crack: merge(...([[-0.1, 0.1, 0.5, 0.3], [0.13, 0.02, -0.4, 0.26], [0.02, -0.2, 1.3, 0.2], [0.1, 0.24, 0.1, 0.16]] as const).map(([x, z, a, l]) => new THREE.BoxGeometry(l, 0.008, 0.014).rotateY(a).translate(x, 0.103, z))),
  drift: merge(puff(0.13, -0.3, 0.02, -0.2).scale(1, 0.75, 1), puff(0.1, -0.16, 0.05, -0.33), puff(0.11, 0.33, 0.04, 0.17)),
  fieldSnow: merge(...ringOf(6, (a, i) => puff(0.075 + (i % 2) * 0.03, Math.cos(a + 0.5) * 0.31, 0.0, Math.sin(a + 0.5) * 0.31).scale(1, 0.55, 1).translate(0, 0.115, 0))),
  roofSnow: merge(roofCover, new THREE.BoxGeometry(0.085, 0.035, 0.085).translate(0.14, 0.49, -0.1)),
  bark: merge(...[0.03, 0.12, 0.21, 0.3].map((y) => new THREE.CylinderGeometry(0.15, 0.185, 0.085, 10).translate(0, y + 0.02, 0))),
  palmA: mergeGeometries(ringOf(5, (a) => frond(a, 0.52, 0.16, 0.34)))!,
  palmB: mergeGeometries(ringOf(5, (a) => frond(a + 0.63, 0.44, 0.27, 0.36)))!,
  nuts: merge(puff(0.055, 0.09, 0.28, 0.05), puff(0.055, -0.07, 0.28, 0.08), puff(0.05, 0, 0.28, -0.1)),
  palmStem: new THREE.CylinderGeometry(0.06, 0.11, 0.4, 9).translate(0, 0.19, 0),
  palmHeart: puff(0.085, 0, 0.4, 0),
  star: star(0.1).translate(-0.24, 0.1, -0.17),
  stripes: merge(...[-0.165, -0.055, 0.055, 0.165].flatMap((x) => [0.203, -0.203].map((z) => new THREE.BoxGeometry(0.05, 0.24, 0.012).translate(x, 0.12, z))),
    ...[-0.15, -0.05, 0.05, 0.15].flatMap((z) => [0.223, -0.223].map((x) => new THREE.BoxGeometry(0.012, 0.24, 0.05).translate(x, 0.12, z)))),
  cap: merge(new THREE.SphereGeometry(0.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1).translate(0, 0.17, 0)),
  capUnder: merge(new THREE.CylinderGeometry(0.395, 0.17, 0.07, 20).translate(0, 0.14, 0)),
  capDots: merge(...([[0, 1.5, 0.075], [0.6, 0.95, 0.06], [1.9, 0.85, 0.07], [3.1, 0.98, 0.055], [4.3, 0.8, 0.07], [5.4, 1.0, 0.06], [1.25, 0.4, 0.05], [2.6, 0.38, 0.045], [3.8, 0.4, 0.05], [5.0, 0.42, 0.045], [0.1, 0.42, 0.05]] as const).map(([a, e, q]) => new THREE.SphereGeometry(q, 10, 8).scale(1, 0.45, 1).rotateZ(-(Math.PI / 2 - e)).rotateY(-a).translate(Math.cos(a) * Math.cos(e) * 0.395, 0.17 + Math.sin(e) * 0.36, Math.sin(a) * Math.cos(e) * 0.395))),
  capStem: new THREE.CylinderGeometry(0.1, 0.14, 0.2, 12).translate(0, 0.07, 0),
  spire: merge(new THREE.ConeGeometry(0.3, 0.34, 8).translate(0, 0.4, 0), new THREE.ConeGeometry(0.11, 0.24, 8).rotateZ(-0.35).translate(0.035, 0.6, 0), new THREE.BoxGeometry(0.07, 0.16, 0.07).translate(0.14, 0.4, -0.1)),
  tower: merge(new THREE.CylinderGeometry(0.19, 0.21, 0.26, 10).translate(0, 0.12, 0)),
  windows: merge(...[0.1, 1.5, -1.35].map((a, i) => new THREE.SphereGeometry(0.045, 10, 8).scale(1, 1.35, 0.4).rotateY(a).translate(Math.sin(a) * 0.2, 0.13 - (i ? 0 : 0.02), Math.cos(a) * 0.2))),
  starTop: (() => { const q = star(0.065); q.rotateX(Math.PI / 2).translate(0.085, 0.75, 0); return q; })(),
  twinkles: merge(...ringOf(6, (a, i) => new THREE.OctahedronGeometry(0.024 + (i % 2) * 0.012, 0).scale(0.7, 1.5, 0.7).translate(Math.cos(a) * (0.16 + (i % 3) * 0.1), 0.15 + (i % 2) * 0.05, Math.sin(a) * (0.16 + (i % 3) * 0.1)))),
  ledge: merge(new THREE.CylinderGeometry(0.15, 0.2, 0.05, 7).rotateY(0.4).translate(0, 0.14, 0)),
};
const peakSnow = [[0.3, 0.3], [0.225, 0.29], [0.16, 0.27]].map(([r, h], k) => new THREE.CylinderGeometry(0.066, r, h, 7).rotateY(k * 0.6).translate(0, 0.475 - h / 2, 0));

/** Kristallgruppe: ein großer Kristall als Bergstufe, kleine lehnen daran. */
const shard = (r0: number, h: number, x: number, z: number, lean: number, turn: number, y = 0) => {
  const g = mergeGeometries([new THREE.CylinderGeometry(r0, r0 * 0.82, h * 0.7, 6).toNonIndexed().translate(0, h * 0.35, 0), new THREE.ConeGeometry(r0, h * 0.3, 6).toNonIndexed().translate(0, h * 0.85, 0)])!;
  g.deleteAttribute('uv');
  return g.rotateZ(-lean).rotateY(turn).translate(x, y, z);
};
const crystals = [0, 1, 2].map((k) => mergeGeometries([0, 1, 2].map((i) => { const a = i * 2.1 + k, d = [0.33, 0.25, 0.17][k]; return shard(0.06 - k * 0.008, 0.3 - k * 0.03, Math.cos(a) * d, Math.sin(a) * d, 0.4, -a); }))!);
const tip = mergeGeometries([shard(0.085, 0.3, 0, 0, 0, 0.3, 0.27), shard(0.05, 0.2, 0.07, 0.03, 0.35, 0.3, 0.27), shard(0.045, 0.17, -0.06, 0.04, 0.35, 2.7, 0.27)])!;

/** Steine, die in Winter oder Strand anders aussehen; `null` heißt: wie gewohnt. */
function dressed(stone: Stone, level: number, isTop: boolean, occupied: boolean): THREE.Object3D[] | null {
  if (land === 'winter') switch (stone) {
    case 'leaf': return [mesh(T.firStem, M.wood), mesh(T.firGreen, M.leafA), mesh(T.firSnow, X.ice)];
    case 'rock': return [mesh(rock(level, isTop), level % 2 ? M.rockDark : M.rock), ...(isTop ? [mesh(peakSnow[level], X.ice)] : [])];
    case 'water': return [mesh(G.water, M.water), mesh(T.crack, M.foam), mesh(T.drift, X.ice)];
    case 'field': { const b = occupied ? MEADOW.edge : MEADOW.full; return [mesh(G.field, M.field), mesh(b.petals, M.petal), mesh(b.hearts, M.heart), mesh(b.stems, M.stem), mesh(T.fieldSnow, X.ice)]; }
    default: return null;
  }
  if (land === 'magie') switch (stone) {
    case 'leaf': return [mesh(T.capStem, M.wood), mesh(T.capUnder, X.gill), mesh(T.cap, M.leafA), mesh(T.capDots, X.spots)];
    case 'rock': return [mesh(rock(level, false), level % 2 ? M.rockDark : M.rock), mesh(crystals[level], level % 2 ? X.crystalB : X.crystal), ...(isTop ? [mesh(tip, X.crystal)] : [])];
    case 'water': return [mesh(G.water, M.water), mesh(G.ripples, M.foam), mesh(G.lily, M.lily), mesh(T.twinkles, X.sparkle)];
    case 'house': if (level === 0) return null; else {
      const parts = [mesh(G.plinth, M.plinth), ...([[T.tower, M.wall], [T.spire, M.roof], [T.windows, M.door], [T.starTop, X.sparkle]] as const).map(([q, m]) => { const o = mesh(q, m); o.position.y = 0.05; return o; })];
      return parts;
    }
    default: return null;
  }
  if (land === 'strand') switch (stone) {
    case 'wood': return [mesh(T.bark, M.wood), mesh(G.trunkTop, M.woodTop)];
    case 'leaf': return [mesh(T.palmStem, M.wood), mesh(T.palmA, X.frondA), mesh(T.palmB, X.frondB), mesh(T.nuts, X.coconut), mesh(T.palmHeart, M.leafB)];
    case 'water': return [mesh(G.water, M.water), mesh(G.ripples, M.foam), mesh(T.star, X.starfish)];
    case 'rock': return [mesh(rock(level, isTop), level % 2 ? M.rockDark : M.rock)];
    default: return null;
  }
  return null;
}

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
  const g = new THREE.Group(), special = dressed(stone, level, isTop, occupied);
  if (special) {
    g.add(...special);
    if (stone === 'leaf') { g.scale.setScalar(level === 0 ? 0.95 : 1.12); if (level) g.position.y = -0.08; }
    const holder = new THREE.Group();
    holder.add(g);
    return holder;
  }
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
      if (land === 'winter') { const s = mesh(T.roofSnow, X.ice); s.position.y = 0.05; g.add(s); }
      if (land === 'strand') { const s = mesh(T.stripes, X.stripe); s.position.y = 0.05; g.add(s); }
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
