import { animal, type AnimalCard } from './animals';
import { cellAt, HEXES, NEIGHBORS, orientations } from './board';
import { END_AT_FREE_CELLS, freeCells, MAX_OPEN_CARDS, type Action, type Game } from './game';
import { buildingPoints, canPlace, fieldPoints, landscape, MOUNTAIN_POINTS, riverPoints, TREE_POINTS, type Cell, type Kind, type Stone } from './landscape';

/**
 * Denkteil der starken Computergegner. Die Regeln stehen weiter nur in `game.ts` und `landscape.ts`;
 * hier werden sie in kleine Tabellen übersetzt, damit sich viele tausend Stellungen pro Zug prüfen lassen.
 */
const STONES: Stone[] = ['wood', 'leaf', 'rock', 'water', 'field', 'house'];
const KINDS: Kind[] = ['tree', 'mountain', 'water', 'field', 'building'];
const TREE = 0, MOUNTAIN = 1, WATER = 2, FIELD = 3, BUILDING = 4;

/** Jeder mögliche Stapel bekommt eine Nummer. Stapel, die sich gleich verhalten, teilen sich eine. */
const nameOf = (s: Stone[]) => { const l = landscape({ stack: s, animal: null }); return l ? `${l.kind}${l.height}` : s.join('+'); };
const stacks: Stone[][] = [[]], codes = new Map([['', 0]]), NEXT: number[][] = [];
for (let c = 0; c < stacks.length; c++) {
  NEXT.push(STONES.map((stone) => {
    if (!canPlace({ stack: stacks[c], animal: null }, stone)) return -1;
    const grown = [...stacks[c], stone], name = nameOf(grown);
    if (!codes.has(name)) { codes.set(name, stacks.length); stacks.push(grown); }
    return codes.get(name)!;
  }));
}
const LAND = stacks.map((s) => landscape({ stack: s, animal: null }));
const KIND = LAND.map((l) => (l ? KINDS.indexOf(l.kind) : -1)), TALL = LAND.map((l) => l?.height ?? 0);
const TOP = stacks.map((s) => (s.length ? 1 << STONES.indexOf(s.at(-1)!) : 0));
const code = (c: Cell) => codes.get(nameOf(c.stack))!;
const WOOD1 = codes.get('wood')!, WOOD2 = codes.get('wood+wood')!, HOUSE1 = codes.get('house')!;
const ROCK1 = codes.get('mountain1')!, ROCK2 = codes.get('mountain2')!;
const ring = NEIGHBORS.map((l) => l.reduce((m, i) => m | (1 << i), 0));

/** Wie viele Steine fehlen von Stapel `c` bis zur gewünschten Landschaft? */
const FAR = 9;
const needOf = (kind: Kind, height?: number) => stacks.map((_, c) => {
  let wave = [c];
  for (let d = 0; d < 4; d++) {
    if (wave.some((x) => LAND[x]?.kind === kind && (height === undefined || LAND[x]!.height === height))) return d;
    wave = wave.flatMap((x) => NEXT[x].filter((n) => n >= 0));
  }
  return FAR;
});

/** Eine Tierkarte, vorberechnet: je Ankerfeld alle verschiedenen Lagen als Feldnummern. */
interface Card { id: string; points: number[]; need: number[][]; spots: number[][] }
const compiled = new Map<string, Card>();
function compile(id: string): Card {
  let c = compiled.get(id);
  if (!c) {
    const a: AnimalCard = animal(id), turned = orientations(a.pattern);
    c = { id, points: a.points, need: a.pattern.map((p) => needOf(p.kind, p.height)), spots: HEXES.map(({ q, r }) => {
      const seen = new Set<string>();
      return turned.flatMap((l) => {
        const at = l.map((h) => cellAt(q + h.q, r + h.r)), key = at.map((x, i) => `${x}${a.pattern[i].kind}${a.pattern[i].height}`).sort().join();
        if (at.includes(-1) || seen.has(key)) return [];
        seen.add(key);
        return at;
      });
    }) };
    compiled.set(id, c);
  }
  return c;
}

export interface Mind { cells: number[]; taken: number; cards: Card[]; placed: number[] }
/** Ein fertig gebauter Zug mit seiner Einschätzung. */
interface Plan { mind: Mind; actions: Action[]; value: number }

export const readMind = (cells: Cell[], cards: { id: string; placed: number }[]): Mind => ({
  cells: cells.map(code), taken: cells.reduce((m, c, i) => (c.animal ? m | (1 << i) : m), 0), cards: cards.map((c) => compile(c.id)), placed: cards.map((c) => c.placed),
});
const open = (m: Mind) => m.cards.reduce((n, c, i) => n + (m.placed[i] < c.points.length ? 1 : 0), 0);
const freeOf = (m: Mind) => m.cells.reduce((n, c) => n + (c ? 0 : 1), 0);

/**
 * Gewichte der Einschätzung, in Testpartien geprüft. Je zwei Zahlen: fester Anteil und Anteil,
 * der mit der verbleibenden Spielzeit wächst.
 */
export const WEIGHTS = [
  0.45, 0.35, // Lebensraum: Chance je fehlendem Stein
  0.6, // jede weitere Ansiedlung derselben Karte
  0.3, 0.8, // freies Feld
  0.8, 1, // ein Stamm
  1.8, 2, // zwei Stämme
  0.5, 0.8, // einzelner roter Stein
  0.3, 0.6, // Berg, der noch wachsen kann
  0.3, 0.5, // Berg ohne Nachbarberg, Anteil seiner Punkte
  0.2, 0.5, // einzelnes Blumenfeld
  0.3, 0.3, // Haus, dem noch Steinarten ringsum fehlen
  0.1, 0.4, // Wasserfeld
  0.1, 0.3, // offene Karte
];
export const LONG = 10;

const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const costs = [0, 0, 0, 0, 0];

/** Punkte jetzt, und wenn noch `turns` Züge kommen, dazu der Wert des Angefangenen. */
export function judge(m: Mind, turns: number, W: number[] = WEIGHTS): number {
  const { cells } = m, more = turns > 0, t = Math.min(turns, LONG) / LONG;
  // Kommt vielleicht gar kein Zug mehr, zählt Unfertiges entsprechend weniger.
  const sure = Math.min(1, turns), w = (i: number) => (W[i] + W[i + 1] * t) * sure;
  let v = 0, water = 0, fields = 0, mountains = 0;
  for (let i = 0; i < 24; i++) {
    const k = KIND[cells[i]];
    if (k === WATER) water |= 1 << i; else if (k === FIELD) fields |= 1 << i; else if (k === MOUNTAIN) mountains |= 1 << i;
  }
  for (let i = 0; i < 24; i++) {
    const c = cells[i], k = KIND[c], locked = m.taken >> i & 1;
    if (k === TREE) v += TREE_POINTS[TALL[c]];
    else if (k === MOUNTAIN) {
      if (ring[i] & mountains) v += MOUNTAIN_POINTS[TALL[c]]; else if (more) v += MOUNTAIN_POINTS[TALL[c]] * w(13);
      if (more && !locked && (c === ROCK1 || c === ROCK2)) v += w(11);
    } else if (k === BUILDING) {
      let tops = 0;
      for (const n of NEIGHBORS[i]) tops |= TOP[cells[n]];
      const kinds = bits(tops);
      if (buildingPoints(kinds)) v += buildingPoints(kinds); else if (more) v += 5 * Math.pow(Math.max(0, W[17] + W[18] * t), 3 - kinds) * sure;
    } else if (more) {
      if (c === 0) v += w(3); else if (c === WOOD1) v += w(5); else if (c === WOOD2) v += w(7); else if (c === HOUSE1) v += w(9);
    }
  }
  if (more) v += bits(water) * w(19) + open(m) * w(21);
  for (let rest = fields; rest;) {
    let group = rest & -rest, grow = group;
    while (grow) { let next = 0; for (let g = grow; g; g &= g - 1) next |= ring[31 - Math.clz32(g & -g)]; grow = next & fields & ~group; group |= grow; }
    rest &= ~group;
    v += group & (group - 1) ? fieldPoints(2) : more ? w(15) : 0;
  }
  let river = 0;
  for (let s = water; s; s &= s - 1) {
    let seen = s & -s, wave = seen, d = 1;
    for (;;) { let next = 0; for (let g = wave; g; g &= g - 1) next |= ring[31 - Math.clz32(g & -g)]; wave = next & water & ~seen; if (!wave) break; seen |= wave; d++; }
    if (d > river) river = d;
  }
  v += riverPoints(river);

  const chance = more ? Math.min(0.97, Math.max(0.01, W[0] + W[1] * t)) : 0;
  for (let k = 0; k < m.cards.length; k++) {
    const { points, need, spots } = m.cards[k], n = m.placed[k];
    if (n) v += points[n - 1];
    if (!more || n >= points.length) continue;
    costs.fill(0);
    const size = need.length;
    for (let a = 0; a < 24; a++) {
      if (m.taken >> a & 1 || need[0][cells[a]] > 4) continue;
      const at = spots[a]; let best = 5;
      for (let o = 0; o < at.length; o += size) {
        let sum = 0;
        for (let j = 0; j < size && sum < best; j++) { const x = at[o + j], d = need[j][cells[x]]; sum += d && m.taken >> x & 1 ? FAR : d; }
        if (sum < best) best = sum;
      }
      if (best < 5) costs[best]++;
    }
    // Die nächstliegenden Plätze füllen die nächsten Punktestufen.
    let level = n, fade = 1;
    for (let d = 0; d < 5 && level < points.length; d++) for (let q = costs[d]; q && level < points.length && d <= turns * 3; q--) {
      v += (points[level] - (level ? points[level - 1] : 0)) * (d ? Math.pow(chance, d) : 0.97) * fade * sure;
      level++; fade *= W[2];
    }
  }
  return v;
}

/** Alle Arten, jetzt Tiere anzusiedeln, auch gar nicht. Mit `all` nur die, bei denen danach kein Tier mehr einziehen könnte. */
function settled(p: Plan, turns: number, W: number[], out: Map<string, Plan>, all = false) {
  const key = `${p.mind.cells}|${p.mind.taken}|${p.mind.placed}`;
  if (out.has(key)) return;
  out.set(key, p);
  const { cells, taken, cards, placed } = p.mind;
  let waits = false;
  cards.forEach(({ id, points, need, spots }, k) => {
    if (placed[k] >= points.length) return;
    for (let a = 0; a < 24; a++) {
      if (taken >> a & 1 || need[0][cells[a]]) continue;
      const at = spots[a], size = need.length;
      let fits = false;
      for (let o = 0; o < at.length && !fits; o += size) { fits = true; for (let j = 1; j < size; j++) if (need[j][cells[at[o + j]]]) { fits = false; break; } }
      if (!fits) continue;
      waits = true;
      const mind = { cells, taken: taken | 1 << a, cards, placed: placed.map((n, i) => (i === k ? n + 1 : n)) };
      settled({ mind, actions: [...p.actions, { type: 'settle', card: id, cell: a }], value: judge(mind, turns, W) }, turns, W, out, all);
    }
  });
  if (all && waits) out.set(key, { ...p, value: -Infinity });
}
const top = (plans: Iterable<Plan>, n: number) => [...plans].sort((a, b) => b.value - a.value).slice(0, n);

/** Baut die Steine in allen Reihenfolgen und behält nach jedem Stein nur die `width` besten Stellungen. */
function build(start: Mind, hand: number[], width: number, turnsAfter: (m: Mind) => number, W: number[]): Plan[] {
  let now: (Plan & { hand: number[] })[] = [{ mind: start, actions: [], value: 0, hand }];
  for (let left = hand.length; left; left--) {
    const next = new Map<string, Plan & { hand: number[] }>();
    for (const p of now) p.hand.forEach((stone, h) => {
      if (p.hand.indexOf(stone) !== h) return;
      const rest = p.hand.filter((_, i) => i !== h);
      for (let i = 0; i < 24; i++) {
        const c = NEXT[p.mind.cells[i]][stone];
        if (c < 0 || p.mind.taken >> i & 1) continue;
        const cells = p.mind.cells.slice(); cells[i] = c;
        const key = `${cells}|${p.mind.taken}|${p.mind.placed}|${rest}`;
        if (next.has(key)) continue;
        const mind = { ...p.mind, cells };
        next.set(key, { mind, actions: [...p.actions, { type: 'place', hand: h, cell: i }], value: judge(mind, turnsAfter(mind), W), hand: rest });
      }
    });
    const more = new Map<string, Plan & { hand: number[] }>();
    for (const p of top(next.values(), width * 2) as (Plan & { hand: number[] })[]) {
      const all = new Map<string, Plan>();
      settled(p, turnsAfter(p.mind), W, all, left === 1);
      for (const [k, x] of all) { const key = `${k}|${p.hand}`; if (!more.has(key)) more.set(key, { ...x, hand: p.hand }); }
    }
    now = top(more.values(), width) as typeof now;
  }
  return now;
}

/** So viele Felder füllt man im Schnitt je Zug. */
const PACE = 2.1;
/**
 * Wie viele eigene Züge kommen nach diesem noch? Geschätzt daran, wie schnell die anderen ihre Inseln bisher füllen,
 * und am Beutel. Wer in der Runde später dran ist, kann die Partie beenden, bevor man selbst wieder an der Reihe ist.
 */
function clock(g: Game, who: number) {
  const others = g.players.flatMap((p, i) => {
    if (i === who) return [];
    const free = freeCells(p), stones = p.cells.reduce((n, c) => n + c.stack.length, 0);
    const pace = (24 - free + 3 * PACE) / (stones / 3 + 3);
    return [(free - END_AT_FREE_CELLS) / pace + (i > who ? -0.5 : 0.5)];
  });
  const limit = Math.max(0.15, Math.min(...others, g.bag.length / 3 / g.players.length));
  return (m: Mind) => {
    const free = freeOf(m);
    return g.ending || free <= END_AT_FREE_CELLS ? 0 : Math.min(limit, Math.max(0.5, (free - END_AT_FREE_CELLS) / PACE));
  };
}

const withCard = (m: Mind, id: string): Mind => ({ ...m, cards: [...m.cards, compile(id)], placed: [...m.placed, 0] });

/** Alle sinnvollen Züge, beste zuerst. `width` bestimmt, wie gründlich gebaut wird. */
function options(mind: Mind, displays: number[][], market: string[], turnsAfter: (m: Mind) => number, width: number, W: number[], deep: boolean): (Plan & { display: number; card: string | null })[] {
  const out: (Plan & { display: number; card: string | null })[] = [];
  const room = open(mind) < MAX_OPEN_CARDS, cards = market.filter((id) => !mind.cards.some((c) => c.id === id));
  displays.forEach((hand, display) => {
    if (!hand.length) return;
    const plain = build(mind, hand, width, turnsAfter, W);
    for (const p of plain.slice(0, deep ? 3 : 1)) {
      out.push({ ...p, display, card: null });
      // Ein Tier erst nach dem Bauen nehmen: geht auch, wenn gerade erst eine Karte voll geworden ist.
      if (open(p.mind) < MAX_OPEN_CARDS) for (const card of cards) {
        const m = withCard(p.mind, card), all = new Map<string, Plan>(), turns = turnsAfter(m);
        settled({ mind: m, actions: [...p.actions, { type: 'adopt', card }], value: judge(m, turns, W) }, turns, W, all, true);
        out.push({ ...top(all.values(), 1)[0], display, card: null });
      }
    }
    if (deep && room) for (const card of cards) for (const p of build(withCard(mind, card), hand, width, turnsAfter, W).slice(0, 2)) out.push({ ...p, display, card });
  });
  return out.sort((a, b) => b.value - a.value);
}

const stoneNo = (s: Stone) => STONES.indexOf(s);

export interface Effort { width: number; /** So viele gute Züge werden weitergedacht … */ tries: number; /** … in so vielen ausgedachten Fortsetzungen. */ futures: number; /** So viele Züge weit, danach wird geschätzt. */ depth?: number; /** So viel zählt die erste Einschätzung, gemessen in Fortsetzungen. */ trust?: number; /** Höchstens so lange, in Millisekunden. */ ms?: number }

/** Der beste Zug nach gründlicher Suche. Was im Beutel oder Stapel als Nächstes kommt, wird nie angesehen, nur ausgewürfelt. */
export function think(g: Game, who: number, effort: Effort, random: () => number, W: number[] = WEIGHTS): Action[] {
  const me = g.players[who], mind = readMind(me.cells, me.cards), turnsAfter = clock(g, who);
  // Ein schon begonnener Zug wird mit den Steinen in der Hand zu Ende gebaut.
  const displays = me.building ? [me.hand.map(stoneNo)] : g.displays.map((d) => d.map(stoneNo));
  if (me.building && !me.hand.length) return [{ type: 'finish' }];
  const found = options(mind, displays, me.building && me.took !== false ? [] : g.market, turnsAfter, effort.width, W, true);
  const seen = new Set<string>(), best: typeof found = [];
  for (const o of found) {
    const key = `${o.mind.cells}|${o.mind.taken}|${o.mind.cards.map((c) => c.id)}|${o.mind.placed}`;
    if (!seen.has(key)) { seen.add(key); best.push(o); }
    if (best.length >= Math.max(1, effort.tries)) break;
  }
  let pick = best[0];
  if (best.length > 1 && effort.futures && turnsAfter(pick.mind) > 0) {
    const sums = best.map((b) => b.value * (effort.trust ?? 0)), stop = effort.ms ? performance.now() + effort.ms : Infinity;
    for (let f = 0; f < effort.futures; f++) {
      const round = best.map(() => 0), seed = random();
      let done = true;
      for (let i = 0; i < best.length; i++) {
        if (performance.now() > stop) { done = false; break; }
        round[i] = imagine(g, best[i], turnsAfter(best[i].mind), seeded(seed), W, effort.depth ?? LONG * 2);
      }
      if (!done) break;
      round.forEach((v, i) => { sums[i] += v; });
    }
    pick = best[sums.indexOf(Math.max(...sums))];
  }
  const first: Action[] = !me.building ? [{ type: 'take', display: pick.display, card: pick.card }] : pick.card ? [{ type: 'adopt', card: pick.card }] : [];
  return [...first, ...pick.actions, { type: 'finish' }];
}

const seeded = (seed: number) => { let s = Math.floor(seed * 2 ** 31) | 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };

/** Spielt die eigene Insel mit ausgewürfelten Steinen und Tieren `depth` Züge weiter und schätzt dann die Endpunkte. */
function imagine(g: Game, from: Plan & { display: number }, turns: number, random: () => number, W: number[], depth: number): number {
  // Ein halber Zug heißt: In jeder zweiten Fortsetzung kommt noch einer.
  const rounds = Math.floor(turns + random());
  if (rounds <= 0) return judge(from.mind, 0, W);
  const unseen = g.bag.map(stoneNo), deck = [...g.deck];
  const pull = <T,>(l: T[]) => { const i = Math.floor(random() * l.length), x = l[i]; l[i] = l[l.length - 1]; l.pop(); return x; };
  const row = () => (unseen.length < 3 ? g.bag.length ? [0, 1, 2].map(() => stoneNo(g.bag[Math.floor(random() * g.bag.length)])) : [0, 2, 3] : [pull(unseen), pull(unseen), pull(unseen)]);
  let mind = from.mind;
  const market = g.market.filter((id) => !mind.cards.some((c) => c.id === id));
  for (let t = rounds, steps = depth; t > 0; t--) {
    // Die anderen nehmen inzwischen Steine und Karten weg, deshalb liegt jede Runde Neues aus.
    const displays = [row(), row(), row()];
    if (market.length && random() < 0.5) pull(market);
    while (market.length < 5 && deck.length) market.push(pull(deck));
    const after = (m: Mind) => { const free = freeOf(m); return free <= END_AT_FREE_CELLS ? 0 : Math.min(t - 1, Math.max(0.5, (free - END_AT_FREE_CELLS) / PACE)); };
    const next = options(mind, displays, market, after, 1, W, false)[0];
    for (const c of next.mind.cards.slice(mind.cards.length)) market.splice(market.indexOf(c.id), 1);
    mind = next.mind;
    if (after(mind) === 0) break;
    if (!--steps) return judge(mind, after(mind), W);
  }
  return judge(mind, 0, W);
}
