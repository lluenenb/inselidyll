import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { center, HEXES } from '../engine/board';
import { setLampGlow } from './models';

/** Licht und Farben zu Beginn, in der Mitte und am Ende einer Partie. */
const TIMES = [
  { sky: '#a9d8e2', fog: '#f8e8d4', sea: '#8fd0d2', sun: '#ffdcb0', power: 3.0, up: '#f3f8ff', down: '#d6d8a8', ambient: 2.1, pos: [-6, 6, 4], evening: 0 },
  { sky: '#8accdf', fog: '#dff0e8', sea: '#72c6d0', sun: '#fff0cf', power: 2.7, up: '#f4fbff', down: '#cbd6a0', ambient: 2.0, pos: [-3, 9, 4.5], evening: 0 },
  { sky: '#8f97c9', fog: '#fbc5a2', sea: '#8fa0c9', sun: '#ffa666', power: 3.5, up: '#e0d4f6', down: '#cdb8a0', ambient: 2.5, pos: [5, 4.8, 4], evening: 1 },
] as const;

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

const tuft = (x: number, y: number, z: number, s = 1) => tinted(new THREE.ConeGeometry(0.012 * s, 0.11 * s, 4).translate(x, y + 0.05 * s, z), '#8cbc5c');
const bloom = (x: number, y: number, z: number, color: string) => [
  tinted(new THREE.SphereGeometry(0.021, 6, 5).translate(x, y + 0.085, z), color), tuft(x, y - 0.02, z)];

/** Gräser und winzige weiße Blüten auf leeren Feldern, in drei Varianten. */
const meadows = [3, 8, 21].map((seed) => {
  const r = seeded(seed), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 0.1 + r() * 0.31, x = Math.cos(a) * d, z = Math.sin(a) * d;
    parts.push(...(i < 2 ? bloom(x, 0, z, '#ffffff') : [tuft(x, -0.005, z)]));
  }
  return mergeGeometries(parts)!;
});
export function meadowModel(i: number) {
  const m = new THREE.Mesh(meadows[i % 3], painted);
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
  private evening = 0;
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
    this.ground.push(put(blob(3.95, 0.12, 0.16, 0.4), lambert('#f3dfb2'), -0.66),
      put(blob(3.5, 0.2, 0.13, 0.2), lambert('#abd07f'), -0.44));

    // Blumen und Gräser am Inselrand, Steine am Strand
    const deco: THREE.BufferGeometry[] = [];
    const centers = HEXES.map(center);
    for (let i = 0; i < 210; i++) {
      const a = random() * 6.283, r = 2.95 + random() * 0.5, x = Math.cos(a) * r * 1.02, z = Math.sin(a) * r * 0.87;
      if (centers.some((c) => Math.hypot(c.x - x, c.z - z) < 0.58)) continue;
      deco.push(...(random() < 0.5 ? bloom(x, -0.12, z, ['#ffffff', '#f7a5b8', '#c9a7ea'][Math.floor(random() * 3)]) : [tuft(x, -0.12, z, 1.3)]));
    }
    for (let i = 0; i < 15; i++) {
      const a = random() * 6.283;
      deco.push(tinted(new THREE.IcosahedronGeometry(0.08 + random() * 0.1, 1).scale(1, 0.75, 1).translate(Math.cos(a) * 3.85, -0.45, Math.sin(a) * 3.34), '#c6c4c0'));
    }
    for (let i = 0; i < 6; i++) deco.push(tinted(new THREE.BoxGeometry(0.5, 0.05, 0.15).translate(2.35 + i * 0.02, -0.36, 3.05 + i * 0.18), '#bd8f62'));
    for (const [x, z] of [[2.15, 3.2], [2.68, 3.9], [2.2, 3.9]]) deco.push(tinted(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 7).translate(x, -0.45, z), '#96683f'));
    this.ground.push(put(mergeGeometries(deco.map((g) => { const n = g.index ? g.toNonIndexed() : g; return n; }))!, painted, 0, true));

    const hills: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + random() * 0.4, d = 19 + random() * 6, s = 2.4 + random() * 1.8;
      hills.push(tinted(new THREE.SphereGeometry(s, 20, 12).scale(1.2, 0.45, 1).translate(Math.cos(a) * d, -1, Math.sin(a) * d), ['#9ccb9a', '#aad3ae', '#b8dabd'][i % 3]));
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
    this.setTime(0);
  }

  /** 0 ist der Morgen, 1 der Abend. */
  setTime(t: number) {
    const k = Math.min(1.9999, Math.max(0, t) * 2), a = TIMES[Math.floor(k)], b = TIMES[Math.floor(k) + 1], f = k % 1;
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
    this.fireflies.visible = this.evening > 0.02;
    (this.fireflies.material as THREE.PointsMaterial).opacity = this.evening;
    for (const b of this.butterflies) b.body.visible = this.evening < 0.5;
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
    (this.fireflies.material as THREE.PointsMaterial).opacity = this.evening * (0.75 + 0.25 * Math.sin(t * 1.7));
    this.fireflies.position.set(Math.sin(t * 0.3) * 0.15, Math.sin(t * 0.5) * 0.1, Math.cos(t * 0.27) * 0.15);
  }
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
