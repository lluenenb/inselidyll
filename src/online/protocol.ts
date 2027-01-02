import { FIGURES } from '../engine/animals';
import type { Land } from '../engine/landscape';
import type { Level } from '../engine/levels';
import type { Action, Game, Mode } from '../engine/game';
import type { Clock } from './clock';
import type { Played } from './played';
import type { Step, UndoTo, Vote, Voted } from './undo';

/** Spielstand eines Raums, auf Wunsch mit Zeit pro Zug. */
export type OnlineGame = Game & { clock?: Clock; /** Plätze, die das Spiel verlassen haben. Dort zieht der Computer. */ left?: number[]; /** Je Platz die Stufe des Computergegners, bei Menschen `null`. */ bots?: (Level | null)[]; /** Zum Zurücknehmen auf Abstimmung. */ steps?: Step[]; vote?: Vote; voted?: Voted; /** Verbrauchte Spielzeit, wenn gewünscht. */ played?: Played; /** Zuletzt auf ein anderes Gerät gewechselter Platz. */ moved?: { who: number; at: number }; /** Pause in einer Partie ohne Zeitlimit; sonst hält die Uhr sie fest. */ halt?: { at: number; by: number } };
export type Status = 'lobby' | 'playing' | 'over';
/** Was alle in einem Raum sehen. Beutel und Kartenstapel sind darin immer leer. */
export interface RoomView {
  code: string;
  version: number;
  status: Status;
  names: string[];
  /** Gewähltes Tier je Person; in älteren Räumen leer. */
  looks: string[];
  /** Je Platz die Stufe des Computergegners, bei Menschen `null`. */
  bots: (Level | null)[];
  game: OnlineGame | null;
  /** Eigener Platz, 0 ist die Person, die den Raum eröffnet hat. */
  me: number;
  /** Letzte Änderung in Millisekunden. */
  changed: number;
  /** Uhrzeit des Servers bei der Antwort; fehlt in Live-Meldungen. */
  now?: number;
}
export type Request =
  | { type: 'create'; name: string; look?: string }
  | { type: 'join'; code: string; name: string; look?: string }
  | { type: 'look'; code: string; look: string }
  /** Wer sitzt in diesem Raum? Und: einen Platz mit diesem Gerät übernehmen. */
  | { type: 'peek'; code: string }
  | { type: 'claim'; code: string; seat: number }
  | { type: 'get' | 'again' | 'nudge'; code: string }
  /** `leave`: nur ich gehe. `close`: Raum für alle löschen. */
  | { type: 'leave' | 'close'; code: string }
  | { type: 'start'; code: string; mode: Mode; packs?: string[]; only?: boolean; land?: Land; seconds?: number | null; played?: boolean }
  /** Computergegner dazuholen (`seat` null), umstellen oder wegschicken (`level` null). */
  | { type: 'seatBot'; code: string; seat: number | null; level: Level | null }
  /** Der Computergegner, der dran ist, macht seinen nächsten Schritt. `at` ist die Fassung, auf die sich das bezieht: Fragen mehrere zugleich, zählt nur die erste. Den ganzen Zug (`actions`) rechnet das Handy aus, es hat mehr Zeit als der Server. Der prüft jeden Schritt und rechnet selbst, wenn etwas fehlt oder nicht stimmt. */
  | { type: 'bot'; code: string; at: number; actions?: Action[] }
  | { type: 'pause'; code: string; on: boolean }
  /** Die Zeit ist um. Die eigene Person schickt mit, was sie schon gebaut hat. */
  | { type: 'timeout'; code: string; actions: Action[] }
  /** Zwischenstand beim Bauen, damit die anderen live zusehen. */
  | { type: 'draft'; code: string; actions: Action[] }
  | { type: 'take'; code: string; display: number; card: string | null }
  /** Um Erlaubnis bitten, den eigenen Zug zurückzunehmen, und darüber abstimmen. */
  | { type: 'undo'; code: string; to: UndoTo }
  | { type: 'vote'; code: string; yes: boolean }
  | { type: 'adopt'; code: string; card: string; actions: Action[] }
  /** Der ganze Bauteil des Zugs auf einmal; der Server prüft jeden Schritt. */
  | { type: 'finish'; code: string; actions: Action[] };

/** Wer hat angehalten und wann? */
export const pausedBy = (g: OnlineGame | null | undefined) => g?.clock?.paused ?? g?.halt ?? null;

export const MAX_PLAYERS = 5;
export const LOOKS = FIGURES;
const STANDARD = ['frog', 'squirrel', 'raccoon', 'hare', 'kingfisher'];
export const looksOf = (r: { names: string[]; looks?: string[] }) => r.names.map((_, i) => r.looks?.[i] ?? STANDARD[i]);
/** Plätze der Menschen, die noch da sind. */
export const peopleOf = (r: { names: string[]; bots: (Level | null)[]; game: OnlineGame | null }) => r.names.map((_, i) => i).filter((i) => !r.bots[i] && !r.game?.left?.includes(i));
/** Den Raum leitet, wer von den verbliebenen Menschen zuerst da war. */
export const hostOf = (r: Parameters<typeof peopleOf>[0]) => peopleOf(r)[0] ?? -1;
/** Das Wunschtier, wenn es noch frei ist, sonst ein anderes freies. */
export const freeLook = (wish: unknown, taken: string[]) => [wish, ...STANDARD, ...LOOKS].find((l): l is string => LOOKS.includes(l as string) && !taken.includes(l as string))!;
/** Nach dieser Pause darf die Gruppe einen Zug vom Computer spielen lassen. */
export const NUDGE_MS = 120_000;
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
