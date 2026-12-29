import type { Action } from '../engine/game';
import type { RoomView } from '../online/protocol';

/** Verbindung eines Online-Raums zum Spielbildschirm. */
export interface Table {
  room: RoomView;
  take(display: number, card: string | null): Promise<void>;
  finish(actions: Action[]): Promise<void>;
  /** Zeigt den anderen den Zwischenstand beim Bauen. */
  draft(actions: Action[]): void;
  nudge(): Promise<void>;
  /** Zeit pro Zug: anhalten oder weiterlaufen lassen. */
  pause(on: boolean): Promise<void>;
  /** Die Zeit ist um; der Rest des Zugs wird gelost. */
  timeout(actions: Action[]): Promise<void>;
  again(): Promise<void>;
  /** Nur ich gehe, oder der Raum wird für alle gelöscht. Danach geht es ins Hauptmenü. */
  quit(type: 'leave' | 'close'): Promise<void>;
}
