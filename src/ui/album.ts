import type { Game, Player } from '../engine/game';

/** Eine beendete Partie mit den Inseln aller, gespeichert nur auf diesem Gerät. */
export interface Memory { date: number; me: number; names?: string[]; looks: string[]; packs: string[]; players: Pick<Player, 'cells' | 'cards'>[] }
const KEY = 'inselidyll.album.v1', KEEP = 80;

export function loadAlbum(): Memory[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Memory[]; } catch { return []; }
}

/** Merkt sich die Partie; wer eine schon beendete noch einmal öffnet, bekommt keinen zweiten Eintrag. */
export function rememberIsland(game: Game, me: number, names: string[] | undefined, looks: string[]) {
  const players = game.players.map(({ cells, cards }) => ({ cells, cards })), same = JSON.stringify(players), album = loadAlbum();
  if (album.some((m) => JSON.stringify(m.players) === same)) return;
  const next = [{ date: Date.now(), me, names, looks, packs: game.packs ?? [], players }, ...album].slice(0, KEEP);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ohne Speicher spielbar */ }
}
