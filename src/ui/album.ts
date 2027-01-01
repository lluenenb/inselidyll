import { FIGURE_OF } from '../engine/animals';
import { score, type Game, type Player } from '../engine/game';
import type { Land } from '../engine/landscape';

/** Eine beendete Partie mit den Inseln aller. Liegt auf diesem Gerät und, mit Profil-Code, auch auf dem Server. */
export interface Memory { date: number; me: number; names?: string[]; looks: string[]; packs: string[]; land?: Land; /** Gegen den Computer. */ bots?: boolean; players: Pick<Player, 'cells' | 'cards'>[] }
const KEY = 'inselidyll.album.v1', KEEP = 80;

export function loadAlbum(): Memory[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Memory[]; } catch { return []; }
}

export function saveAlbum(album: Memory[]) {
  try { localStorage.setItem(KEY, JSON.stringify(album.slice(0, KEEP))); } catch { /* ohne Speicher spielbar */ }
}

/** Legt zwei Sammlungen zusammen, neueste zuerst. Dieselbe Partie von zwei Geräten zählt einmal; `first` gewinnt. */
export function mergeAlbums(first: Memory[], second: Memory[]): Memory[] {
  const seen = new Set<string>();
  return [...first, ...second].filter((m) => {
    const key = JSON.stringify(m.players.map((p) => [p.cells.map((c) => [c.stack, c.animal]), p.cards.map((c) => [c.id, c.placed])]));
    return !seen.has(key) && !!seen.add(key);
  }).sort((a, b) => b.date - a.date).slice(0, KEEP);
}

/** Merkt sich die Partie; wer eine schon beendete noch einmal öffnet, bekommt keinen zweiten Eintrag. */
export function rememberIsland(game: Game, me: number, names: string[] | undefined, looks: string[], bots = false) {
  const players = game.players.map(({ cells, cards }) => ({ cells, cards }));
  saveAlbum(mergeAlbums(loadAlbum(), [{ date: Date.now(), me, names, looks, packs: game.packs ?? [], ...(game.land && { land: game.land }), players, ...(bots && { bots }) }]));
}

/** Die Spieler einer gemerkten Partie so, wie das Spiel sie kennt. */
export const playersOf = (m: Memory): Player[] => m.players.map((p) => ({ ...p, hand: [], building: false }));
export const totalsOf = (m: Memory) => playersOf(m).map((p) => score(p).total);
/** Platz von Person `i`; bei Gleichstand teilen sich mehrere denselben. */
export const placeOf = (totals: number[], i: number) => totals.filter((n) => n > totals[i]).length + 1;

/** Zahlen fürs Profil. Gezählt wird immer nur die eigene Insel. */
export function albumStats(album: Memory[]) {
  const lodgers = new Map<string, number>();
  let shared = 0, wins = 0, record = 0;
  for (const m of album) {
    const totals = totalsOf(m);
    record = Math.max(record, totals[m.me]);
    // Siege zählen nur gegen Menschen.
    if (totals.length > 1 && !m.bots) { shared++; if (placeOf(totals, m.me) === 1) wins++; }
    for (const c of m.players[m.me].cards) if (c.placed) { const id = FIGURE_OF[c.id] ?? c.id; lodgers.set(id, (lodgers.get(id) ?? 0) + c.placed); }
  }
  return { games: album.length, shared, wins, record, lodgers: [...lodgers].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n) };
}
