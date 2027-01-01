import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { center, HEXES } from '../engine/board';
import type { Land } from '../engine/landscape';
import { land, setLampGlow } from './models';

/** Licht und Farben zu Beginn, in der Mitte und am Ende einer Partie. */
const MEADOW_TIMES = [
  { sky: '#a9d8e2', fog: '#f8e8d4', sea: '#8fd0d2', sun: '#ffdcb0', power: 3.0, up: '#f3f8ff', down: '#d6d8a8', ambient: 2.1, pos: [-6, 6, 4], evening: 0 },
  { sky: '#8accdf', fog: '#dff0e8', sea: '#72c6d0', sun: '#fff0cf', power: 2.7, up: '#f4fbff', down: '#cbd6a0', ambient: 2.0, pos: [-3, 9, 4.5], evening: 0 },
  { sky: '#8f97c9', fog: '#fbc5a2', sea: '#8fa0c9', sun: '#ffa666', power: 3.5, up: '#e0d4f6', down: '#cdb8a0', ambient: 2.5, pos: [5, 4.8, 4], evening: 1 },
];
const TIMES: Record<Land, typeof MEADOW_TIMES> = {
  wiese: MEADOW_TIMES,
  winter: [
    { sky: '#b9d3ea', fog: '#f3eef3', sea: '#8fbdd6', sun: '#ffe2cc', power: 2.3, up: '#eaf2ff', down: '#c9d6ea', ambient: 1.75, pos: [-6, 6, 4], evening: 0 },
    { sky: '#a3cbe8', fog: '#eaf3fa', sea: '#7bb4d3', sun: '#fff4e2', power: 2.2, up: '#eef5ff', down: '#c8d6ea', ambient: 1.7, pos: [-3, 9, 4.5], evening: 0 },
    { sky: '#1f2c5c', fog: '#6f83b8', sea: '#4b6399', sun: '#b9b6ff', power: 1.9, up: '#a9bcf5', down: '#6d7cb4', ambient: 2.0, pos: [5, 5.5, 4], evening: 1 },
  ],
  strand: [
    { sky: '#9fdcec', fog: '#fff0d8', sea: '#6fd6d6', sun: '#ffe0b4', power: 2.9, up: '#f3fbff', down: '#ecd8a8', ambient: 1.9, pos: [-6, 6, 4], evening: 0 },
    { sky: '#6fcdec', fog: '#dcf6f2', sea: '#45cbd2', sun: '#fff3d2', power: 2.7, up: '#f4fcff', down: '#ead6a4', ambient: 1.85, pos: [-3, 9, 4.5], evening: 0 },
    { sky: '#e88fa8', fog: '#ffc48a', sea: '#c98fa8', sun: '#ff9a5c', power: 3.4, up: '#f6cfe0', down: '#e0a87c', ambient: 2.1, pos: [5, 4.4, 4], evening: 1 },
  ],
  magie: [
    { sky: '#b79be8', fog: '#f7d9ee', sea: '#9a8fe0', sun: '#ffe0ea', power: 2.5, up: '#f6eaff', down: '#c9a8e8', ambient: 1.9, pos: [-6, 6, 4], evening: 0 },
    { sky: '#9a86e4', fog: '#eacdf2', sea: '#8279d8', sun: '#fff0e0', power: 2.4, up: '#f2e8ff', down: '#bda0e6', ambient: 1.85, pos: [-3, 9, 4.5], evening: 0 },
    { sky: '#241a5c', fog: '#7a4fa8', sea: '#3f3590', sun: '#c8a8ff', power: 2.2, up: '#c0a8ff', down: '#6a4fae', ambient: 2.1, pos: [5, 5.2, 4], evening: 1 },
  ],
};
/** Ufer, Inselrand, Hügel und kleine Dinge je Landschaft. */
const GROUND: Record<Land, { shore: string; rim: string; hills: string[]; stone: string; tuft: string }> = {
  wiese: { shore: '#f3dfb2', rim: '#abd07f', hills: ['#9ccb9a', '#aad3ae', '#b8dabd'], stone: '#c6c4c0', tuft: '#8cbc5c' },
  winter: { shore: '#d5e6f1', rim: '#edf3f8', hills: ['#dbe7f1', '#e6eef6', '#cfdeeb'], stone: '#aab4c4', tuft: '#a9bfae' },
  strand: { shore: '#fbedc8', rim: '#f0d9a2', hills: ['#8ccb96', '#a2d6a4', '#f0dcae'], stone: '#cfc4b8', tuft: '#a9c070' },
  magie: { shore: '#e5cdf0', rim: '#a58fdc', hills: ['#a894e0', '#b9a4ea', '#9a86d6'], stone: '#b8a8e8', tuft: '#6fc4b0' },
};

export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function tinted(geo: THREE.BufferGeometry, color: string) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}
const painted = new THREE.MeshLambertMaterial({ vertexColors: true });

const tuft = (x: number, y: number, z: number, s = 1, color = GROUND[land].tuft) => tinted(new THREE.ConeGeometry(0.012 * s, 0.11 * s, 4).translate(x, y + 0.05 * s, z), color);
const bloom = (x: number, y: number, z: number, color: string) => [
  tinted(new THREE.SphereGeometry(0.021, 6, 5).translate(x, y + 0.085, z), color), tuft(x, y - 0.02, z)];

/** Gräser und winzige weiße Blüten auf leeren Feldern, in drei Varianten. */
const shell = (x: number, y: number, z: number, color: string, s = 1) => tinted(new THREE.SphereGeometry(0.045 * s, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 0.8).rotateY(x * 9).translate(x, y, z), color);
const shroom = (x: number, y: number, z: number, s: number, color: string) => [tinted(new THREE.CylinderGeometry(0.01 * s, 0.014 * s, 0.09 * s, 6).translate(x, y + 0.045 * s, z), '#f7ecff'), tinted(new THREE.SphereGeometry(0.045 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y + 0.085 * s, z), color)];
const meadowCache = new Map<Land, THREE.BufferGeometry[]>();
const meadows = () => meadowCache.get(land) ?? meadowCache.set(land, [3, 8, 21].map((seed) => {
  const r = seeded(seed), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 0.1 + r() * 0.31, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (land === 'winter') { parts.push(i < 4 ? tuft(x, -0.02, z, 0.8) : tinted(new THREE.SphereGeometry(0.05 + r() * 0.05, 8, 6).scale(1.2, 0.3, 1).translate(x, 0, z), '#ffffff')); continue; }
    if (land === 'magie') { parts.push(...(i < 3 ? shroom(x, 0, z, 0.6 + r() * 0.5, ['#ff8fc4', '#7fe0e8', '#ffd76a'][i]) : [tuft(x, -0.005, z)])); continue; }
    if (land === 'strand') { parts.push(i < 2 ? shell(x, 0, z, ['#ffffff', '#ffc9b8'][i]) : i < 5 ? tuft(x, -0.005, z, 1.1) : tinted(new THREE.SphereGeometry(0.014, 5, 4).translate(x, 0.004, z), '#d9bb82')); continue; }
    parts.push(...(i < 2 ? bloom(x, 0, z, '#ffffff') : [tuft(x, -0.005, z)]));
  }
  return mergeGeometries(parts)!;
})).get(land)!;
export function meadowModel(i: number) {
  const m = new THREE.Mesh(meadows()[i % 3], painted);
  m.rotation.y = i;
  return m;
}

/** Weiche, leicht unregelmäßige Inselform. */
function blob(radius: number, height: number, bevel: number, phase: number) {
  const points = Array.from({ length: 64 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    const r = radius * (1 + 0.045 * (Math.sin(a * 3 + phase) * 0.6 + Math.sin(a * 5 + 1 + phase) * 0.4));
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r * 0.87);
  });
  const outline = new THREE.Shape(new THREE.SplineCurve([...points, points[0]]).getPoints(140));
  return new THREE.ExtrudeGeometry(outline, { depth: height, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4 }).rotateX(-Math.PI / 2);
}

const lambert = (color: string, flat = false) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const glass = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

/** Meer, Strand, Wiese, Tageslicht und kleine Bewegungen rund um das Spielbrett. */
export class Environment {
  private group = new THREE.Group();
  private fog = new THREE.Fog('#ffffff', 40, 70);
  private sky = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight();
  private sea: THREE.MeshBasicMaterial;
  private foam: THREE.Mesh[] = [];
  private glints: THREE.InstancedMesh[] = [];
  private boat = new THREE.Group();
  private butterflies: { body: THREE.Group; wings: THREE.Mesh[]; phase: number }[] = [];
  private fireflies: THREE.Points;
  /** Landschaft, mit der diese Insel gebaut wurde. */
  readonly land = land;
  private evening = 0;
  private flakes: THREE.Points | null = null;
  private rocks: THREE.Mesh | null = null;
  private aurora: THREE.Mesh | null = null;
  private ground: THREE.Mesh[] = [];
  private horizon!: THREE.Mesh;

  constructor(scene: THREE.Scene, private host: HTMLElement) {
    const random = seeded(11);
    const { sun, group } = this;
    scene.add(group, this.sky, sun, sun.target);
    scene.fog = this.fog;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.035;
    Object.assign(sun.shadow.camera, { left: -4.8, right: 4.8, top: 4.8, bottom: -4.8, near: 0.1, far: 24 });

    const put = (g: THREE.BufferGeometry, m: THREE.Material, y = 0, shadow = false) => {
      const o = new THREE.Mesh(g, m);
      o.position.y = y;
      o.receiveShadow = true;
      o.castShadow = shadow;
      group.add(o);
      return o;
    };
    this.sea = new THREE.MeshBasicMaterial();
    put(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), this.sea, -0.62).receiveShadow = false;
    [[4.75, 0.2], [4.5, 0.36], [4.27, 0.65]].forEach(([r, o], i) => this.foam.push(put(blob(r, 0.001, 0.001, 0.4), glass('#ffffff', o), -0.605 + i * 0.006)));
    this.ground.push(put(blob(3.95, 0.12, 0.16, 0.4), lambert(GROUND[land].shore), -0.66),
      put(blob(3.5, 0.2, 0.13, 0.2), lambert(GROUND[land].rim), -0.44));

    // Blumen und Gräser am Inselrand, Steine am Strand
    const deco: THREE.BufferGeometry[] = [];
    const centers = HEXES.map(center);
    for (let i = 0; i < 210; i++) {
      const a = random() * 6.283, r = 2.95 + random() * 0.5, x = Math.cos(a) * r * 1.02, z = Math.sin(a) * r * 0.87;
      if (centers.some((c) => Math.hypot(c.x - x, c.z - z) < 0.58)) continue;
      if (land !== 'wiese') { if (random() < 0.45) deco.push(...(land === 'magie' ? (random() < 0.5 ? shroom(x, -0.125, z, 0.9 + random(), ['#ff8fc4', '#7fe0e8', '#ffd76a'][i % 3]) : [tuft(x, -0.12, z, 1.3)]) : [land === 'winter' ? (random() < 0.5 ? tuft(x, -0.13, z, 1.1) : tinted(new THREE.SphereGeometry(0.07 + random() * 0.07, 8, 6).scale(1.2, 0.4, 1).translate(x, -0.12, z), '#ffffff')) : random() < 0.6 ? tuft(x, -0.12, z, 1.5) : shell(x, -0.115, z, ['#ffffff', '#ffc9b8', '#f7e3a8'][i % 3], 1.1)])); continue; }
      deco.push(...(random() < 0.5 ? bloom(x, -0.12, z, ['#ffffff', '#f7a5b8', '#c9a7ea'][Math.floor(random() * 3)]) : [tuft(x, -0.12, z, 1.3)]));
    }
    for (let i = 0; i < 15; i++) {
      const a = random() * 6.283;
      deco.push(tinted(new THREE.IcosahedronGeometry(0.08 + random() * 0.1, 1).scale(1, 0.75, 1).translate(Math.cos(a) * 3.85, -0.45, Math.sin(a) * 3.34), GROUND[land].stone));
    }
    if (land === 'winter') deco.push(...winterThings());
    if (land === 'strand') deco.push(...beachThings());
    if (land === 'magie') deco.push(...magicThings());
    for (let i = 0; i < 6; i++) deco.push(tinted(new THREE.BoxGeometry(0.5, 0.05, 0.15).translate(2.35 + i * 0.02, -0.36, 3.05 + i * 0.18), '#bd8f62'));
    for (const [x, z] of [[2.15, 3.2], [2.68, 3.9], [2.2, 3.9]]) deco.push(tinted(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 7).translate(x, -0.45, z), '#96683f'));
    this.ground.push(put(mergeGeometries(deco.map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; }))!, painted, 0, true));

    const hills: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + random() * 0.4, d = 19 + random() * 6, s = 2.4 + random() * 1.8;
      hills.push(tinted(new THREE.SphereGeometry(s, 20, 12).scale(1.2, 0.45, 1).translate(Math.cos(a) * d, -1, Math.sin(a) * d), GROUND[land].hills[i % 3]));
    }
    this.horizon = put(mergeGeometries(hills)!, painted);

    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 8, 0, 7, Math.PI / 2, Math.PI / 2), lambert('#dc7562'));
    (hull.material as THREE.Material).side = THREE.DoubleSide;
    hull.scale.set(0.62, 0.7, 1.35);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.1), lambert('#e9cfa2'));
    bench.position.y = -0.05;
    this.boat.add(hull, bench);
    this.boat.position.set(3.1, -0.42, 3.75);
    this.boat.rotation.y = 0.5;
    group.add(this.boat);

    // Glitzern auf dem Wasser in zwei Gruppen, die sich abwechseln
    const line = new THREE.PlaneGeometry(1, 0.022).rotateX(-Math.PI / 2);
    for (let k = 0; k < 2; k++) {
      const mesh = new THREE.InstancedMesh(line, glass('#ffffff', 0.5), 60);
      const m = new THREE.Matrix4();
      for (let i = 0; i < 60; i++) {
        const a = random() * 6.283, d = 5.1 + random() * 11;
        mesh.setMatrixAt(i, m.makeScale(0.12 + random() * 0.4, 1, 1).setPosition(Math.cos(a) * d, -0.6, Math.sin(a) * d));
      }
      this.glints.push(mesh);
      group.add(mesh);
    }

    const wing = new THREE.CircleGeometry(0.075, 12).scale(0.8, 1, 1).translate(0.055, 0, 0).rotateX(-Math.PI / 2);
    ['#ffffff', '#ffd976', '#f6a9c0', '#c5b1ee'].forEach((color, i) => {
      const body = new THREE.Group(), material = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
      const wings = [0, Math.PI].map((turn) => {
        const holder = new THREE.Group(), w = new THREE.Mesh(wing, material);
        holder.rotation.y = turn;
        holder.add(w);
        body.add(holder);
        return w;
      });
      this.butterflies.push({ body, wings, phase: i * 1.9 });
      group.add(body);
    });

    const spots = Array.from({ length: 42 }, () => [(random() - 0.5) * 6, 0.25 + random() * 1.1, (random() - 0.5) * 4.8]).flat();
    this.fireflies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)),
      new THREE.PointsMaterial({ map: glow(), size: 0.3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe58a' }));
    group.add(this.fireflies);
    if (land === 'magie') {
      this.boat.visible = false;
      const rocks = new THREE.Mesh(mergeGeometries(floatingRocks().map((q) => (q.index ? q.toNonIndexed() : q)))!, painted);
      rocks.castShadow = true;
      group.add(this.rocks = rocks);
      // Sterne am Himmel und als Spiegelung auf dem Wasser
      const at = Array.from({ length: 360 }, (_, i) => { const a = random() * 6.283, d = 24 + random() * 16; return i < 200 ? [Math.cos(a) * d, 2 + random() * 15, Math.sin(a) * d] : [Math.cos(a) * (5.5 + random() * 15), -0.58, Math.sin(a) * (5.5 + random() * 15)]; }).flat();
      group.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.PointsMaterial({ map: glow(), size: 0.42, transparent: true, depthWrite: false, fog: false, color: '#fff6d8', blending: THREE.AdditiveBlending })));
    }
    if (land === 'winter') {
      const at = Array.from({ length: 420 }, () => [(random() - 0.5) * 15, random() * 7 - 0.5, (random() - 0.5) * 13]).flat();
      this.flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)),
        new THREE.PointsMaterial({ map: glow(), size: 0.15, transparent: true, depthWrite: false, color: '#ffffff', opacity: 0.95 }));
      this.aurora = new THREE.Mesh(curtain(), new THREE.MeshBasicMaterial({ map: lights(), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      group.add(this.flakes, this.aurora);
      // Eisschollen auf dem Meer
      const floes: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 26; i++) { const a = random() * 6.283, d = 5.3 + random() * 7; floes.push(tinted(new THREE.CylinderGeometry(0.2 + random() * 0.45, 0.25 + random() * 0.45, 0.07, 6 + (i % 3)).scale(1.3, 1, 1).rotateY(a * 3).translate(Math.cos(a) * d, -0.6, Math.sin(a) * d), '#eef6fb')); }
      group.add(new THREE.Mesh(mergeGeometries(floes)!, painted));
      this.boat.visible = false;
    }
    this.setTime(0);
  }

  /** 0 ist der Morgen, 1 der Abend. */
  setTime(t: number) {
    const k = Math.min(1.9999, Math.max(0, t) * 2), a = TIMES[this.land][Math.floor(k)], b = TIMES[this.land][Math.floor(k) + 1], f = k % 1;
    const mix = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), f);
    const num = (x: number, y: number) => x + (y - x) * f;
    this.sea.color = mix(a.sea, b.sea);
    this.fog.color = mix(a.fog, b.fog);
    this.sky.color = mix(a.up, b.up);
    this.sky.groundColor = mix(a.down, b.down);
    this.sky.intensity = num(a.ambient, b.ambient);
    this.sun.color = mix(a.sun, b.sun);
    this.sun.intensity = num(a.power, b.power);
    this.rays.set(num(a.pos[0], b.pos[0]), num(a.pos[1], b.pos[1]), num(a.pos[2], b.pos[2]));
    this.shine();
    this.evening = Math.max(0, num(a.evening, b.evening) * 1.4 - 0.4);
    setLampGlow(this.evening);
    this.fireflies.visible = this.land !== 'winter' && (this.land === 'magie' || this.evening > 0.02);
    if (this.aurora) { this.aurora.visible = this.evening > 0.02; (this.aurora.material as THREE.MeshBasicMaterial).opacity = this.evening * 0.85; }
    (this.fireflies.material as THREE.PointsMaterial).opacity = Math.max(this.land === 'magie' ? 0.55 : 0, this.evening);
    for (const b of this.butterflies) b.body.visible = this.land !== 'winter' && this.evening < 0.5;
    this.host.style.background = `linear-gradient(${mix(a.sky, b.sky).getStyle()}, ${this.fog.color.getStyle()} 45%)`;
  }

  /** Strand, Wiese und Schaum für eine Nachbarinsel; die Formen werden geteilt. */
  shore(): THREE.Group {
    const g = new THREE.Group();
    for (const m of [...this.foam, ...this.ground]) {
      const copy = m.clone();
      copy.scale.setScalar(1);
      copy.receiveShadow = m.receiveShadow;
      g.add(copy);
    }
    const boat = this.boat.clone();
    boat.rotation.z = 0;
    g.add(boat);
    return g;
  }

  /** Mit Nachbarinseln rücken die fernen Hügel weiter weg. */
  setHorizon(wide: boolean) { this.horizon.scale.setScalar(wide ? 1.35 : 1); }

  /** Schatten gibt es nur rund um diesen Punkt. */
  shadeAround(x: number, z: number) { this.sun.target.position.set(x, 0, z); this.shine(); }
  private rays = new THREE.Vector3();
  private shine() { this.sun.position.copy(this.sun.target.position).add(this.rays); }

  setDistance(d: number) { this.fog.near = d + 3; this.fog.far = d + 27; }

  /** Kleine Bewegungen; `t` in Sekunden. */
  tick(t: number) {
    if (this.rocks) this.rocks.position.y = Math.sin(t * 0.6) * 0.06;
    if (this.flakes) {
      const p = this.flakes.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, ((((i * 0.618) % 1) * 7 - t * (0.35 + (i % 5) * 0.06)) % 7 + 7) % 7 - 0.5);
      p.needsUpdate = true;
      this.flakes.position.x = Math.sin(t * 0.3) * 0.3;
    }
    this.foam.forEach((f, i) => { const s = 1 + Math.sin(t * 0.7 - i * 0.7) * 0.009; f.scale.set(s, 1, s); });
    this.glints.forEach((g, i) => {
      (g.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.3 * Math.sin(t * 0.8 + i * Math.PI);
      g.position.x = Math.sin(t * 0.15 + i) * 0.4;
    });
    this.boat.position.y = -0.42 + Math.sin(t * 1.1) * 0.018;
    this.boat.rotation.z = Math.sin(t * 0.9) * 0.05;
    for (const { body, wings, phase } of this.butterflies) {
      const s = t * 0.22 + phase, x = Math.sin(s * 1.3 + phase) * 2.7, z = Math.cos(s + phase * 2) * 2;
      body.rotation.y = Math.atan2(x - body.position.x, z - body.position.z);
      body.position.set(x, 0.75 + Math.sin(s * 5) * 0.22, z);
      const flap = 0.2 + Math.abs(Math.sin(t * 7 + phase)) * 1.1;
      wings.forEach((w) => { w.rotation.z = flap; });
    }
    (this.fireflies.material as THREE.PointsMaterial).opacity = Math.max(this.land === 'magie' ? 0.55 : 0, this.evening) * (0.75 + 0.25 * Math.sin(t * 1.7));
    this.fireflies.position.set(Math.sin(t * 0.3) * 0.15, Math.sin(t * 0.5) * 0.1, Math.cos(t * 0.27) * 0.15);
  }
}

const ball = (r: number, x: number, y: number, z: number, color: string) => tinted(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), color);
/** Schneemann, Tannen am Ufer und ein Schlitten. */
function winterThings() {
  const out: THREE.BufferGeometry[] = [], [x, z] = [-2.55, 2.75], y = -0.33;
  out.push(ball(0.24, x, y + 0.2, z, '#ffffff'), ball(0.17, x, y + 0.52, z, '#ffffff'), ball(0.125, x, y + 0.77, z, '#ffffff'),
    tinted(new THREE.ConeGeometry(0.025, 0.13, 7).rotateX(Math.PI / 2).translate(x + 0.02, y + 0.77, z + 0.17), '#f08a35'),
    ...[-0.045, 0.045].map((d) => ball(0.015, x + d, y + 0.81, z + 0.115, '#2e3440')), ...[0.44, 0.55].map((h) => ball(0.017, x, y + h, z + 0.172, '#2e3440')),
    tinted(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16).translate(x, y + 0.87, z), '#39435c'), tinted(new THREE.CylinderGeometry(0.095, 0.095, 0.13, 16).translate(x, y + 0.94, z), '#39435c'),
    tinted(new THREE.TorusGeometry(0.125, 0.032, 8, 18).rotateX(Math.PI / 2).translate(x, y + 0.66, z), '#d2554b'), tinted(new THREE.BoxGeometry(0.06, 0.2, 0.025).rotateZ(0.15).translate(x + 0.09, y + 0.56, z + 0.15), '#d2554b'));
  for (const [fx, fz, s] of [[-3.55, -1.1, 1], [-3.2, -1.95, 1.25], [3.45, -1.35, 1.15], [3.65, 0.5, 0.85], [-3.62, 0.9, 0.8]]) for (const [r, h, up] of [[0.27, 0.34, 0.08], [0.21, 0.3, 0.27], [0.14, 0.26, 0.45]]) out.push(
    tinted(new THREE.ConeGeometry(r * s, h * s, 9).translate(fx, -0.3 + (up + h / 2) * s, fz), '#4f9468'), tinted(new THREE.ConeGeometry(r * s * 0.72, h * s * 0.72, 9).translate(fx, -0.3 + (up + h * 0.68) * s, fz), '#ffffff'));
  const sled = [new THREE.BoxGeometry(0.62, 0.03, 0.3).translate(0, 0.14, 0), ...[-0.12, 0.12].flatMap((d) => [new THREE.BoxGeometry(0.72, 0.025, 0.03).translate(0, 0.02, d), new THREE.BoxGeometry(0.03, 0.12, 0.03).translate(-0.2, 0.08, d), new THREE.BoxGeometry(0.03, 0.12, 0.03).translate(0.2, 0.08, d)])];
  out.push(...sled.map((g, i) => tinted(g.rotateY(0.5).translate(2.95, -0.33, 2.35), i ? '#8a5a3a' : '#d2554b')));
  return out;
}
/** Zwei schwebende Felsen, nur neben der eigenen Insel. */
function floatingRocks() {
  const out: THREE.BufferGeometry[] = [], gem = (x: number, y: number, z: number, h: number, c: string, lean = 0) => tinted(new THREE.OctahedronGeometry(0.1, 0).scale(1, h / 0.2, 1).rotateZ(lean).translate(x, y + h / 2, z), c);
  for (const [x, y, z, s] of [[-3.95, 1.1, -0.9, 0.95], [4.1, 1.35, -0.3, 0.8]]) {
    out.push(tinted(new THREE.ConeGeometry(0.42 * s, 0.6 * s, 7).rotateX(Math.PI).translate(x, y - 0.3 * s, z), '#9a90c4'), tinted(new THREE.CylinderGeometry(0.44 * s, 0.42 * s, 0.1 * s, 7).translate(x, y + 0.04 * s, z), '#8fd8b0'), gem(x + 0.1 * s, y + 0.08 * s, z, 0.45 * s, '#d8c8ff', 0.12), gem(x - 0.14 * s, y + 0.08 * s, z + 0.08, 0.28 * s, '#a8ecff', -0.25), ...shroom(x - 0.05 * s, y + 0.08 * s, z + 0.24 * s, 2.2 * s, '#ff8fc4'));
  }
  return out;
}
/** Riesenpilze und Kristalle am Ufer. */
function magicThings() {
  const out: THREE.BufferGeometry[] = [], gem = (x: number, y: number, z: number, h: number, c: string, lean = 0) => tinted(new THREE.OctahedronGeometry(0.1, 0).scale(1, h / 0.2, 1).rotateZ(lean).translate(x, y + h / 2, z), c);
  for (const [x, z, s, c] of [[-2.75, 2.55, 7, '#ff8fc4'], [-2.35, 2.95, 4.5, '#ffd76a'], [-3.1, 2.1, 4, '#7fe0e8'], [3.4, 1.5, 4.5, '#ff8fc4']] as const) out.push(...shroom(x, -0.34, z, s, c), ...[0.5, 2.4, 4.2].map((a) => tinted(new THREE.SphereGeometry(0.008 * s, 7, 5).translate(x + Math.cos(a) * 0.028 * s, -0.34 + 0.116 * s, z + Math.sin(a) * 0.028 * s), '#ffffff')));
  for (const [x, z, h, c, l] of [[2.9, 2.35, 0.75, '#d8c8ff', 0.1], [3.1, 2.2, 0.5, '#a8ecff', -0.3], [2.72, 2.5, 0.42, '#f5b8ea', 0.4], [-3.7, 0.4, 0.5, '#a8ecff', 0.2], [-3.62, 0.62, 0.34, '#d8c8ff', -0.25]] as const) out.push(gem(x, -0.42, z, h, c, l));
  return out;
}
/** Sonnenschirm, Handtuch, Ball und Seesterne. */
function beachThings() {
  const out: THREE.BufferGeometry[] = [], [x, z] = [-2.75, 2.5], y = -0.36;
  for (let i = 0; i < 8; i++) out.push(tinted(new THREE.SphereGeometry(0.5, 6, 6, (i / 8) * 6.2832, 6.2832 / 8, 0, 1.15).scale(1, 0.62, 1).rotateZ(-0.18).translate(x + 0.1, y + 0.52, z), i % 2 ? '#fffaf0' : '#ef6a58'));
  out.push(tinted(new THREE.CylinderGeometry(0.016, 0.016, 0.9, 7).translate(0, 0.45, 0).rotateZ(-0.12).translate(x, y, z), '#f5ead2'));
  for (let i = 0; i < 5; i++) out.push(tinted(new THREE.BoxGeometry(0.075, 0.016, 0.62).translate((i - 2) * 0.075, 0, 0).rotateY(0.7).translate(x + 0.72, y + 0.04, z + 0.42), i % 2 ? '#ffffff' : '#45b8c4'));
  for (let i = 0; i < 6; i++) out.push(tinted(new THREE.SphereGeometry(0.13, 5, 10, (i / 6) * 6.2832, 6.2832 / 6).rotateZ(0.5).translate(x + 1.35, y + 0.12, z + 0.45), ['#ffffff', '#ffd22e', '#ffffff', '#ef6a58', '#ffffff', '#45b8c4'][i]));
  for (const [sx, sz, c] of [[3.35, 1.6, '#ff8f6b'], [-3.7, 0.5, '#f7a5b8'], [1.2, 3.25, '#ff8f6b']] as const) {
    const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.2832, d = i % 2 ? 0.06 : 0.14; return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d); }));
    out.push(tinted(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(sx, -0.37, sz), c));
  }
  return out;
}
/** Polarlicht: ein gewellter Vorhang weit hinter der Insel. */
function curtain() {
  const g = new THREE.PlaneGeometry(110, 15, 140, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, -34 + Math.sin(x * 0.16) * 4 + Math.sin(x * 0.43) * 1.4); p.setY(i, p.getY(i) + 11.5 + Math.sin(x * 0.11) * 1.8); }
  return g;
}
function lights() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 128 }), x = c.getContext('2d')!;
  for (let i = 0; i < 1024; i++) {
    const k = 0.62 + 0.26 * Math.sin(i * 0.021) + 0.25 * Math.sin(i * 0.083 + 1) * Math.sin(i * 0.31), edge = Math.min(1, 1.8 * Math.sin((i / 1024) * Math.PI)), g = x.createLinearGradient(0, 0, 0, 128), a = Math.max(0, k) * edge;
    g.addColorStop(0, 'rgba(150,110,240,0)'); g.addColorStop(0.35, `rgba(140,120,245,${a * 0.45})`); g.addColorStop(0.75, `rgba(90,240,180,${a * 0.95})`); g.addColorStop(0.92, `rgba(120,255,200,${a * 0.5})`); g.addColorStop(1, 'rgba(120,255,200,0)');
    x.fillStyle = g; x.fillRect(i, 0, 1, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.18, '#ffffffee'); g.addColorStop(0.3, '#ffffff55'); g.addColorStop(1, '#ffffff00');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
