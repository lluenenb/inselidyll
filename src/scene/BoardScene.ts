import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { center, HEXES, NEIGHBORS } from '../engine/board';
import { buildingScores, type Cell, type Land, type Stone } from '../engine/landscape';
import { Environment, meadowModel } from './environment';
import { Neighbour, placeAround, type Archipelago, type Place } from './neighbour';
import { hitModel, land, occupiedModel, riverLink, stackHeight, stackModel, stoneModel, tileModel } from './models';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const outBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const TAP_DISTANCE = 9;
const AMBIENT_MS = 33;

/** Von der Bedienung verdeckte Ränder in Pixeln; die Insel sitzt in der freien Fläche. */
export interface Insets { top: number; right: number; bottom: number }

const RING = new THREE.TorusGeometry(0.42, 0.022, 6, 36).rotateX(-Math.PI / 2);
const DISC = new THREE.CircleGeometry(0.42, 36).rotateX(-Math.PI / 2);
/** Auf Schnee und Sand wären weiße Ränder kaum zu sehen. */
const MARK: Record<Land, string> = { wiese: '#ffffff', winter: '#2f8fdc', strand: '#149aa5', magie: '#ffffff' };
const SMOKE = new THREE.SphereGeometry(1, 10, 8);

interface Slot { root: THREE.Group; model: THREE.Group | null; hit: THREE.Mesh; column: THREE.Mesh; ring: THREE.Mesh; figure: THREE.Object3D | null; key: string; stack: Stone[]; animal: string | null; meadow: THREE.Object3D; smoke: THREE.Mesh[] }

/** Zeichnet ein Brett und meldet, welches Feld berührt wird. Im Ruhezustand laufen nur die kleinen Bewegungen der Umgebung. */
export class BoardScene {
  /** Getipptes Feld oder −1 für Meer und Strand. */
  onTap: (cell: number) => void = () => {};
  /** Getippte Insel einer anderen Person. */
  onVisit: (island: number) => void = () => {};
  onHover: (cell: number | null) => void = () => {};
  /** Ob auf diesem Feld ein gerade gesetzter Stein liegt, den man wegziehen darf. */
  canGrab: (cell: number) => boolean = () => false;
  /** Beim Bauen dreht ein Finger auf der Insel nie die Kamera, nur auf dem Meer oder mit zwei Fingern. */
  building = false;
  onGrab: (cell: number) => void = () => {};
  onDrag: (e: PointerEvent) => void = () => {};
  /** Loslassen; `null` heißt abgebrochen. */
  onDrop: (e: PointerEvent | null) => void = () => {};

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 170);
  private controls: OrbitControls;
  private slots: Slot[] = [];
  private ghost: THREE.Group | null = null;
  private tweens: { start: number; ms: number; step: (t: number) => void }[] = [];
  private frame = 0;
  private dirty = true;
  private last = 0;
  private env: Environment;
  private links = new THREE.Group();
  private insets: Insets = { top: 0, right: 0, bottom: 0 };
  private placed = false;
  private time = 0;
  private timed = false;
  private ambient = !reduced();
  private pace = { slow: 0, count: 0, before: 0 };
  private fitDistance = 0;
  private down: { x: number; y: number; id: number } | null = null;
  private grab: { cell: number; pulling: boolean } | null = null;
  private observer: ResizeObserver;
  /** Rundflug am Ende der Partie. */
  private flight: { start: number; ms: number; orbit: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; home: THREE.Vector3; done: () => void; frames: number } | null = null;

  private neighbours = new Map<number, Neighbour>();
  private around: { at: number; n: number } | null = null;
  /** Flug von einer Insel zur nächsten; die eigentliche Kamera wartet schon am Ziel. */
  private crossing: { start: number; ms: number; turn: number; far: number; from: THREE.Vector3; spots: Map<number, Place>; frames: number } | null = null;
  private waiting: (() => void) | null = null;

  constructor(private host: HTMLElement, private spin = false) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const el = this.renderer.domElement;
    host.append(el);

    this.renderer.shadowMap.autoUpdate = false;
    this.env = new Environment(this.scene, host);
    this.scene.add(this.links);
    HEXES.forEach((h, i) => this.addSlot(center(h), i));

    this.controls = new OrbitControls(this.camera, el);
    Object.assign(this.controls, {
      enablePan: false, enableDamping: !reduced(), dampingFactor: 0.12, minPolarAngle: 0.15, maxPolarAngle: 1.3,
      autoRotate: spin && !reduced(), autoRotateSpeed: 0.5, enableZoom: !spin,
    });
    this.controls.target.set(0, 0.3, 0);
    this.camera.position.set(0.12, 0.92, 1).multiplyScalar(10);
    this.controls.addEventListener('change', this.wake);
    if (spin) el.style.touchAction = 'pan-y';

    // Vor der Kamerasteuerung, damit ein gegriffener Stein nicht die Insel dreht.
    el.addEventListener('pointerdown', this.pointerDown, true);
    el.addEventListener('pointermove', this.pointerMove);
    el.addEventListener('pointerup', this.pointerUp);
    el.addEventListener('pointerleave', this.pointerLeave);
    el.addEventListener('pointercancel', this.pointerLeave);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(host);
    this.resize();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /** Fertiges Standbild ohne Markierungen: alle Bewegungen sind zu Ende, danach lässt sich die Leinwand kopieren. */
  still(cells: Cell[], time: number, insets: Insets, pixelRatio: number): HTMLCanvasElement {
    cancelAnimationFrame(this.frame);
    this.frame = -1; // hält die laufende Schleife an
    this.renderer.setPixelRatio(pixelRatio);
    this.resize();
    this.setBoard(cells, false);
    this.setInsets(insets);
    this.env.setTime(time);
    this.env.tick(2.5);
    this.links.visible = true;
    for (const s of this.slots) {
      const taken = s.model?.getObjectByName('taken');
      if (taken) taken.visible = false;
      if (s.smoke.length) this.drift(s, 1.7);
      if (s.figure) s.figure.rotation.y = this.controls.getAzimuthalAngle();
    }
    this.env.setDistance(this.camera.position.distanceTo(this.controls.target));
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  /** Zeigt die Inseln der anderen im Hintergrund. Geflogen wird nur, wenn jemand eine Insel in der Ferne antippt; sonst blendet das Bild kurz über. */
  setArchipelago(all: Archipelago | null) {
    const n = all?.islands.length ?? 0;
    if (!all || n < 2) {
      this.neighbours.forEach((x) => x.dispose());
      this.neighbours.clear();
      this.around = null;
      this.env.setHorizon(false);
      return;
    }
    const old = this.around, moved = !old || old.at !== all.at || old.n !== n;
    const calm = !reduced() && old && moved && old.n === n, tapped = performance.now() - this.tappedAt < 600;
    const start = calm && tapped && !this.flight ? this.leave(old.at, all.at) : null;
    if (calm && !start) this.fadeOver();
    this.tappedAt = -1e9;
    this.around = { at: all.at, n };
    for (const [i, x] of this.neighbours) if (i === all.at || i >= n) { x.dispose(); this.neighbours.delete(i); }
    all.islands.forEach((cells, i) => {
      if (i === all.at) return;
      let x = this.neighbours.get(i);
      if (!x) { x = new Neighbour(this.env.shore(), all.names[i] ?? ''); this.neighbours.set(i, x); this.scene.add(x.root, x.tag); }
      if (moved) x.place(start?.spots.get(i) ?? placeAround(i, all.at, n));
      x.update(cells);
    });
    if (moved) { this.crossing = start; if (!start) { this.env.shadeAround(0, 0); for (const x of this.neighbours.values()) x.tag.material.opacity = 1; } }
    if (!old) this.env.setHorizon(true);
    this.wake();
  }

  private tappedAt = -1e9;
  /** Legt das letzte Bild über die Szene und blendet es aus. */
  private fadeOver() {
    const el = this.renderer.domElement, { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    this.renderer.render(this.scene, this.camera); // die Leinwand ist nur direkt danach lesbar
    const old = Object.assign(document.createElement('canvas'), { width: Math.min(el.width, w), height: Math.min(el.height, h) });
    old.getContext('2d')!.drawImage(el, 0, 0, old.width, old.height);
    Object.assign(old.style, { position: 'absolute', inset: '0', width: `${w}px`, height: `${h}px`, pointerEvents: 'none' });
    this.host.append(old);
    const gone = () => old.remove();
    old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }).finished.then(gone, gone);
  }

  /** Rechnet den jetzigen Anblick so um, dass die neue Insel in der Mitte liegt. Das Bild springt dabei nicht, auch nicht mitten im Flug. */
  private leave(from: number, to: number) {
    const c = this.crossing, now = performance.now(), k = c ? this.progress(now) : 1;
    const spots = new Map<number, Place>([[from, { x: 0, z: 0, turn: 0, scale: 1 }]]);
    for (const [i, x] of this.neighbours) spots.set(i, x.spot);
    const goal = spots.get(to)!, up = new THREE.Vector3(0, 1, 0);
    const shift = (x: number, z: number) => new THREE.Vector3(x - goal.x, 0, z - goal.z).applyAxisAngle(up, -goal.turn).divideScalar(goal.scale);
    spots.delete(to);
    for (const [i, s] of spots) { const p = shift(s.x, s.z); spots.set(i, { x: p.x, z: p.z, turn: s.turn - goal.turn, scale: s.scale / goal.scale }); }
    const look = c ? c.from.clone().multiplyScalar(1 - k) : new THREE.Vector3(), turn = (c ? c.turn * (1 - k) : 0) - goal.turn, short = Math.atan2(Math.sin(turn), Math.cos(turn));
    return { start: now, ms: 1500 + 700 * (Math.abs(short) / Math.PI), turn: short, far: (c ? c.far ** (1 - k) : 1) / goal.scale, from: shift(look.x, look.z), spots, frames: 0 };
  }
  private progress(now: number) {
    const c = this.crossing!, t = Math.min(1, Math.max(0, (now - c.start) / c.ms));
    return t * t * (3 - 2 * t);
  }

  /** Verschiebt die Kamera für dieses eine Bild auf den Flugweg und gibt ihre Richtung zurück. */
  private drawCrossing(now: number) {
    const c = this.crossing!, k = this.progress(now), away = this.camera.position.clone().sub(this.controls.target), dip = Math.sin(k * Math.PI);
    const s = new THREE.Spherical().setFromVector3(away);
    // Unterwegs etwas tiefer und näher, damit man übers Wasser gleitet.
    s.theta += c.turn * (1 - k);
    s.phi = Math.min(1.25, s.phi + dip * 0.2);
    s.radius *= c.far ** (1 - k) * (1 - dip * 0.1);
    const at = c.from.clone().multiplyScalar(1 - k).add(this.controls.target), position = this.camera.position.clone(), rotation = this.camera.quaternion.clone();
    this.camera.position.setFromSpherical(s).add(at);
    this.camera.lookAt(at);
    const { at: here, n } = this.around!;
    for (const [i, x] of this.neighbours) {
      const a = c.spots.get(i)!, b = placeAround(i, here, n), bend = Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn));
      x.place({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, turn: a.turn + bend * k, scale: a.scale * (b.scale / a.scale) ** k });
    }
    this.turnFigures(s.theta);
    for (const x of this.neighbours.values()) x.tag.material.opacity = Math.max(0, k * 2 - 1);
    this.renderer.shadowMap.needsUpdate = c.frames++ % 3 === 0;
    this.env.setDistance(s.radius);
    this.renderer.render(this.scene, this.camera);
    this.camera.position.copy(position);
    this.camera.quaternion.copy(rotation);
    if (now - c.start < c.ms) return;
    this.crossing = null;
    this.env.shadeAround(0, 0);
    const go = this.waiting;
    this.waiting = null;
    go?.();
  }

  private turnFigures(angle: number) {
    for (const s of this.slots) if (s.figure) s.figure.rotation.y = angle;
    for (const x of this.neighbours.values()) x.face(angle);
  }

  /** `animate` aus, wenn auf eine andere Insel umgeschaltet wird. */
  setBoard(cells: Cell[], animate = true) {
    let delay = 0;
    let changed = false;
    cells.forEach((cell, i) => {
      const slot = this.slots[i];
      const key = cell.stack.join() + cell.animal;
      if (key === slot.key) return;
      changed = true;
      const grew = animate && cell.stack.length === slot.stack.length + 1;
      const settled = animate && cell.animal && !slot.animal;
      if (slot.model) slot.root.remove(slot.model);
      const turn = (i * 2.4) % 6.28;
      slot.model = cell.animal ? occupiedModel(cell.stack, cell.animal, turn) : stackModel(cell.stack, turn);
      slot.figure = slot.model.getObjectByName('figure') ?? null;
      const h = stackHeight(cell.stack);
      const f = slot.figure;
      if (settled && f) {
        const y = f.position.y, size = f.scale.x;
        this.tween(560, (t) => { f.scale.setScalar(Math.max(0.01, outBack(t) * size)); f.position.y = y + Math.sin(t * Math.PI) * 0.5; });
      }
      if (grew) {
        const top = slot.model.children[cell.stack.length - 1];
        const y = top.position.y;
        this.tween(420, (t) => {
          top.position.y = y + (1 - Math.min(1, t * 1.6)) ** 2 * 1.3;
          const squash = t > 0.6 ? Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.14 : 0;
          top.scale.set(1 + squash, 1 - squash, 1 + squash);
        }, delay);
        delay += 45;
      }
      slot.root.add(slot.model);
      slot.meadow.visible = !cell.stack.length;
      slot.smoke = [];
      slot.column.scale.y = h + 0.02;
      slot.ring.position.y = this.ringHeight(cell.stack);
      Object.assign(slot, { key, stack: cell.stack, animal: cell.animal });
    });
    // Der Schornstein raucht erst, wenn das Haus Punkte bringt. Das hängt auch von den Nachbarfeldern ab.
    if (changed) this.slots.forEach((slot, i) => {
      const lit = buildingScores(cells, i);
      if (lit === slot.smoke.length > 0) return;
      for (const puff of slot.smoke) { puff.removeFromParent(); (puff.material as THREE.Material).dispose(); }
      slot.smoke = lit ? [0, 1, 2].map(() => new THREE.Mesh(SMOKE, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }))) : [];
      const turn = (i * 2.4) % 6.28;
      for (const puff of slot.smoke) {
        puff.userData.base = [Math.cos(turn) * 0.14 - Math.sin(turn) * 0.1, stackHeight(slot.stack) + 0.02, -Math.sin(turn) * 0.14 - Math.cos(turn) * 0.1];
        slot.model!.add(puff);
      }
      if (lit) this.drift(slot, 0);
    });
    if (changed) this.linkRivers(cells, animate);
    this.wake();
  }

  /** Fortschritt der Partie: 0 ist Morgen, 1 Abend. */
  setTime(to: number) {
    if (to === this.time && this.timed) return;
    const from = this.timed ? this.time : to;
    this.timed = true;
    this.time = to;
    this.tween(from === to ? 1 : 2200, (t) => this.env.setTime(from + (to - from) * t * t * (3 - 2 * t)));
  }

  setInsets(to: Insets) {
    const from = this.insets;
    if (from.top === to.top && from.right === to.right && from.bottom === to.bottom && this.placed) return;
    const mix = (t: number) => { const e = 1 - (1 - t) ** 3; this.insets = { top: from.top + (to.top - from.top) * e, right: from.right + (to.right - from.right) * e, bottom: from.bottom + (to.bottom - from.bottom) * e }; this.layout(); };
    if (this.placed) this.tween(320, mix); else mix(1);
    this.placed = true;
  }

  private linkRivers(cells: Cell[], animate: boolean) {
    this.links.clear();
    cells.forEach((c, i) => NEIGHBORS[i].forEach((n) => {
      if (n < i || c.stack[0] !== 'water' || cells[n].stack[0] !== 'water') return;
      const a = this.slots[i].root.position, b = this.slots[n].root.position, link = riverLink();
      link.position.copy(a).add(b).multiplyScalar(0.5);
      link.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      this.links.add(link);
    }));
    // Erst fließen lassen, wenn der neue Stein liegt.
    if (!animate) this.links.visible = true;
    else this.tween(430, (t) => { this.links.visible = t >= 0.7; });
  }

  private drift(slot: Slot, time: number) {
    slot.smoke.forEach((p, k) => {
      const t = (time * 0.22 + k / 3) % 1, [x, y, z] = p.userData.base as number[];
      p.position.set(x + t * 0.16, y + t * 0.55, z);
      p.scale.setScalar(0.055 + t * 0.1);
      (p.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.92;
    });
  }

  /** `settling` blendet die Ränder besetzter Felder aus, damit nur freie Plätze orange leuchten. */
  setHighlights(cells: number[], settling: boolean, movable: number[] = []) {
    const on = new Set(cells), loose = new Set(movable);
    this.slots.forEach((s, i) => {
      s.ring.visible = on.has(i) || loose.has(i);
      s.ring.children[0].visible = on.has(i);
      (s.ring.material as THREE.MeshBasicMaterial).color.set(settling ? '#ff7a1a' : on.has(i) ? MARK[land] : '#ffd766');
      (s.ring.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.set(settling ? '#ff9a3d' : MARK[land]);
      s.ring.scale.setScalar(s.stack.length && s.stack[0] !== 'water' && s.stack[0] !== 'field' ? 1.12 : 1);
      const taken = s.model?.getObjectByName('taken');
      if (taken) taken.visible = !settling;
    });
    this.wake();
  }

  /** Durchscheinende Vorschau eines Steins. */
  setGhost(cell: number | null, stone: Stone | null) {
    this.ghost?.removeFromParent();
    this.ghost = null;
    if (cell !== null && stone) {
      const slot = this.slots[cell];
      this.ghost = stoneModel(stone, slot.stack.length, true);
      this.ghost.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.material = (o.material as THREE.Material).clone();
        Object.assign(o.material, { transparent: true, opacity: 0.68 });
        o.castShadow = false;
      });
      this.ghost.position.y = stackHeight(slot.stack) + 0.05;
      slot.root.add(this.ghost);
    }
    this.wake();
  }

  /** Feld unter einem Bildschirmpunkt. */
  pick(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const hits = ray.intersectObjects(this.slots.flatMap((s) => [s.hit, s.column]))
      .map((h) => this.slots.findIndex((s) => s.hit === h.object || s.column === h.object));
    // Hohe Stapel verdecken Felder dahinter: erlaubte Ziele haben Vorrang.
    return hits.find((i) => this.slots[i].ring.visible) ?? hits[0] ?? null;
  }

  /** Nachbarinsel unter einem Bildschirmpunkt; das Schild zählt mit. */
  private pickIsland(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const sea = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    for (const [i, x] of this.neighbours) if (ray.intersectObject(x.tag).length || (sea && Math.hypot(sea.x - x.root.position.x, sea.z - x.root.position.z) < 4.2)) return i;
    return null;
  }

  /** Bildschirmpunkt eines Feldes, auf Wunsch über dessen Stapel. */
  project(cell: number, above = false) {
    const s = this.slots[cell];
    const v = s.root.position.clone().setY(above ? stackHeight(s.stack) + 0.7 : 0).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** Fliegt zu höchstens `most` Tieren (sonst zu den höchsten Stapeln) und zurück. Gibt eine Funktion zum Abbrechen zurück. */
  tour(most: number, done: () => void): () => void {
    this.endTour();
    if (this.crossing) {
      let stop = () => { this.waiting = null; };
      this.waiting = () => { stop = this.tour(most, done); };
      return () => stop();
    }
    if (reduced()) { const t = setTimeout(done, 3500); return () => clearTimeout(t); }
    const settled = this.slots.filter((s) => s.figure);
    const tall = this.slots.filter((s) => s.stack.length && !s.figure).sort((a, b) => stackHeight(b.stack) - stackHeight(a.stack));
    // Tiere gleichmäßig aus der ganzen Insel nehmen, nicht nur aus einer Ecke.
    const animals = settled.length <= most ? settled : Array.from({ length: most }, (_, i) => settled[Math.floor((i * settled.length) / most)]);
    const spots = [...animals, ...tall].slice(0, Math.max(animals.length, Math.min(3, most)));
    // Im Hochformat ist das Bild schmal, dort bleibt die Kamera weiter weg.
    const reach = 4.1 * Math.min(1.7, Math.max(1, 0.85 / this.camera.aspect)), rise = reach * 0.62;
    const views = spots.map((s) => {
      const at = s.root.position.clone().setY(stackHeight(s.stack) + (s.figure ? 0.25 : -0.1));
      let best = { score: Infinity, angle: 0 };
      for (let k = 0; k < 16; k++) {
        const angle = (k / 16) * Math.PI * 2;
        // Was der Kamera im Weg steht, kostet; von außen auf die Insel zu schauen ist schöner.
        let score = -0.12 * (Math.sin(angle) * at.x + Math.cos(angle) * at.z);
        for (const o of this.slots) {
          if (o === s || !o.stack.length) continue;
          const dx = o.root.position.x - at.x, dz = o.root.position.z - at.z, along = dx * Math.sin(angle) + dz * Math.cos(angle);
          if (along < 0.3 || along > 3.4 || Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle)) > 0.6) continue;
          score += Math.max(0, stackHeight(o.stack) + (o.figure ? 0.5 : 0) - (at.y - 0.2 + (along * rise) / reach)) * 3;
        }
        if (score < best.score) best = { score, angle };
      }
      return { at, angle: best.angle };
    });
    const home = this.camera.position.clone(), centre = this.controls.target.clone(), away = home.clone().sub(centre);
    const begin = Math.atan2(away.x, away.z), wide = Math.hypot(away.x, away.z), turn = Math.PI * 2;
    // Einmal ganz herum: jedes Tier kommt dran, wenn die Kamera an seiner besten Seite vorbeikommt.
    const ahead = (a: number) => begin + ((((a - begin) % turn) + turn) % turn);
    views.sort((a, b) => ahead(a.angle) - ahead(b.angle));
    this.controls.enabled = false;
    this.flight = {
      start: performance.now(), ms: 2600 + views.length * 1800, home, done, frames: 0,
      // Winkel, Abstand und Höhe der Kamera über dem jeweils betrachteten Punkt.
      orbit: new THREE.CatmullRomCurve3([new THREE.Vector3(begin, wide, away.y), ...views.map((v) => new THREE.Vector3(ahead(v.angle), reach, rise)), new THREE.Vector3(begin + turn, wide, away.y)], false, 'catmullrom', 0.4),
      look: new THREE.CatmullRomCurve3([centre, ...views.map((v) => v.at), centre], false, 'centripetal'),
    };
    this.wake();
    return () => this.endTour();
  }

  private endTour() {
    const f = this.flight;
    if (!f) return;
    this.flight = null;
    this.camera.position.copy(f.home);
    this.controls.enabled = true;
    this.layout();
  }

  /** Setzt die Kamera auf den Flugweg. */
  private fly(now: number) {
    const f = this.flight!, t = Math.min(1, Math.max(0, (now - f.start) / f.ms)), e = t * t * (3 - 2 * t);
    const o = f.orbit.getPoint(e), at = f.look.getPoint(e);
    this.camera.position.set(at.x + Math.sin(o.x) * o.y, at.y + o.z, at.z + Math.cos(o.x) * o.y);
    this.camera.lookAt(at);
    for (const s of this.slots) if (s.figure) s.figure.rotation.y = Math.atan2(this.camera.position.x - s.root.position.x, this.camera.position.z - s.root.position.z);
    if (t === 1) { this.endTour(); f.done(); }
  }

  private ringHeight = (s: Stone[]) => (s.length ? (s[0] === 'water' || s[0] === 'field' ? 0.13 : 0.03) : 0.015);

  private addSlot({ x, z }: { x: number; z: number }, i: number) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const hit = hitModel();
    hit.scale.y = 0.12;
    const column = hitModel();
    column.scale.set(0.6, 0.02, 0.6);
    const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial());
    ring.add(new THREE.Mesh(DISC, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false })));
    const meadow = meadowModel(i);
    ring.position.y = 0.015;
    ring.visible = false;
    root.add(tileModel(i), meadow, hit, column, ring);
    this.scene.add(root);
    this.slots.push({ root, model: null, hit, column, ring, figure: null, key: 'null', stack: [], animal: null, meadow, smoke: [] });
  }

  private tween(ms: number, step: (t: number) => void, delay = 0) {
    if (reduced()) return step(1);
    step(0);
    this.tweens.push({ start: performance.now() + delay, ms, step });
    this.wake();
  }

  private wake = () => { this.dirty = true; if (!this.frame) this.frame = requestAnimationFrame(this.render); };

  private render = (now: number) => {
    this.frame = 0;
    this.measure(now);
    if (this.dirty || now - this.last >= AMBIENT_MS) {
      const busy = this.dirty;
      this.dirty = false;
      this.last = now;
      this.tweens = this.tweens.filter((w) => {
        const t = Math.min(1, Math.max(0, (now - w.start) / w.ms));
        w.step(t);
        return t < 1;
      });
      const flying = !!this.flight, moving = flying || this.controls.update();
      // Tiere schauen immer zur Kamera, damit man sie aus jeder Richtung erkennt.
      const facing = this.controls.getAzimuthalAngle();
      if (flying) this.fly(now);
      else this.turnFigures(facing);
      if (this.ambient) {
        this.env.tick(now / 1000);
        for (const s of this.slots) if (s.smoke.length) this.drift(s, now / 1000);
      }
      if (this.crossing && !flying) { this.drawCrossing(now); this.dirty = true; }
      else {
        this.env.setDistance(this.camera.position.distanceTo(this.controls.target));
        this.renderer.shadowMap.needsUpdate = this.flight ? this.flight.frames++ % 4 === 0 : busy || moving;
        this.renderer.render(this.scene, this.camera);
      }
      if (this.tweens.length || (moving && !this.controls.autoRotate)) this.dirty = true;
    }
    if (!this.frame && (this.dirty || this.ambient || this.controls.autoRotate)) this.frame = requestAnimationFrame(this.render);
  };

  /** Auf langsamen Geräten erst die Auflösung, dann die Umgebungsbewegung verringern. */
  private measure(now: number) {
    const p = this.pace, ms = now - p.before;
    p.before = now;
    if (ms > 1000) return;
    p.count++;
    if (ms > 42) p.slow++;
    if (p.count < 60) return;
    if (p.slow > 36) {
      if (this.renderer.getPixelRatio() > 1.25) { this.renderer.setPixelRatio(1.25); this.resize(); }
      else { this.ambient = false; this.controls.autoRotate = false; }
    }
    p.count = p.slow = 0;
  }

  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.layout();
  };

  private layout() {
    const { clientWidth: w, clientHeight: h } = this.host, { top, right, bottom } = this.insets;
    if (!w || !h) return;
    const freeW = Math.max(120, w - right), freeH = Math.max(120, h - top - bottom);
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, w / 2 - freeW / 2, h / 2 - (top + freeH / 2), w, h);
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    const fit = Math.max(((right ? 3.4 : 2.75) / tan) * (h / freeH), ((this.spin ? 3.9 : 3.3) / (tan * this.camera.aspect)) * (w / freeW));
    const zoom = this.fitDistance ? this.camera.position.distanceTo(this.controls.target) / this.fitDistance : 1;
    this.fitDistance = fit;
    this.controls.minDistance = fit * 0.45;
    this.controls.maxDistance = fit * 1.25;
    if (this.flight) { this.camera.updateProjectionMatrix(); this.wake(); return; }
    this.camera.position.sub(this.controls.target).setLength(fit * zoom).add(this.controls.target);
    this.controls.update();
    this.wake();
  }

  /** Stein unter dem Finger; bei Berührung zählt auch knapp daneben. */
  private grabbable(e: PointerEvent, cell: number | null): number | null {
    if (cell !== null && this.canGrab(cell)) return cell;
    if (e.pointerType === 'mouse') return null;
    let best: number | null = null, near = 32;
    this.slots.forEach((_, i) => {
      if (!this.canGrab(i)) return;
      const p = this.project(i), d = Math.hypot(p.x - e.clientX, p.y - e.clientY);
      if (d < near) { near = d; best = i; }
    });
    return best;
  }

  private pointerDown = (e: PointerEvent) => {
    // Ein zweiter Finger bedeutet Zoomen, kein Setzen.
    if (this.grab) { e.stopImmediatePropagation(); return; }
    const cell = this.down ? null : this.pick(e.clientX, e.clientY);
    const held = this.down ? null : this.grabbable(e, cell);
    const turn = !this.building || cell === null;
    this.controls.touches.ONE = turn ? THREE.TOUCH.ROTATE : null;
    this.controls.mouseButtons.LEFT = turn ? THREE.MOUSE.ROTATE : null;
    if (held !== null) {
      this.grab = { cell: held, pulling: false };
      this.controls.enabled = false;
      this.renderer.domElement.setPointerCapture(e.pointerId);
    }
    this.down = this.down ? null : { x: e.clientX, y: e.clientY, id: e.pointerId };
    this.onHover(this.down && held === null ? cell : null);
  };
  private pointerMove = (e: PointerEvent) => {
    if (this.grab?.pulling) { this.onDrag(e); return; }
    if (this.grab && this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > TAP_DISTANCE) {
      this.down = null;
      this.grab.pulling = true;
      this.onGrab(this.grab.cell);
      this.onDrag(e);
      return;
    }
    if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > TAP_DISTANCE) { this.down = null; this.onHover(null); }
    else if (!this.down && e.pointerType === 'mouse' && !e.buttons) this.onHover(this.pick(e.clientX, e.clientY));
  };
  private release(e: PointerEvent | null) {
    const pulling = this.grab?.pulling;
    this.grab = null;
    this.controls.enabled = true;
    if (pulling) this.onDrop(e);
    return pulling;
  }
  private pointerUp = (e: PointerEvent) => {
    if (this.release(e)) return;
    const tap = this.down?.id === e.pointerId;
    this.down = null;
    const cell = tap ? this.pick(e.clientX, e.clientY) : null;
    if (e.pointerType !== 'mouse') this.onHover(null);
    if (!tap) return;
    const island = cell === null ? this.pickIsland(e.clientX, e.clientY) : null;
    if (island !== null) { this.tappedAt = performance.now(); this.onVisit(island); } else this.onTap(cell ?? -1);
  };
  private pointerLeave = (e: PointerEvent) => { if (this.grab?.pulling && e.type === 'pointerleave') return; this.release(null); this.down = null; this.onHover(null); };
}
