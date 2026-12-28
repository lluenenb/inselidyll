import type { Action, Game, Mode } from '../engine/game';

export type Status = 'lobby' | 'playing' | 'over';
/** Was alle in einem Raum sehen. Beutel und Kartenstapel sind darin immer leer. */
export interface RoomView {
  code: string;
  version: number;
  status: Status;
  names: string[];
  game: Game | null;
  /** Eigener Platz, 0 ist die Person, die den Raum eröffnet hat. */
  me: number;
  /** Letzte Änderung in Millisekunden. */
  changed: number;
}
export type Request =
  | { type: 'create'; name: string }
  | { type: 'join'; code: string; name: string }
  | { type: 'get' | 'again' | 'nudge'; code: string }
  | { type: 'start'; code: string; mode: Mode }
  /** Zwischenstand beim Bauen, damit die anderen live zusehen. */
  | { type: 'draft'; code: string; actions: Action[] }
  | { type: 'take'; code: string; display: number; card: string | null }
  /** Der ganze Bauteil des Zugs auf einmal; der Server prüft jeden Schritt. */
  | { type: 'finish'; code: string; actions: Action[] };

export const MAX_PLAYERS = 5;
/** Nach dieser Pause darf die Gruppe einen Zug vom Computer spielen lassen. */
export const NUDGE_MS = 120_000;
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
