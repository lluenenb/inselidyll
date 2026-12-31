import type { Action } from '../engine/game';
import type { UndoTo } from '../online/undo';
import type { RoomView } from '../online/protocol';

/** Verbindung eines Online-Raums zum Spielbildschirm. */
export interface Table {
  room: RoomView;
  /** Partie gegen den Computer, ohne Server. */
  bots?: boolean;
  /** Springt über die Züge des Computers. */
  skip?: () => void;
  take(display: number, card: string | null): Promise<void>;
  /** Nachträglich ein Tier nehmen, während man baut. */
  adopt(card: string, actions: Action[]): Promise<void>;
  finish(actions: Action[]): Promise<void>;
  /** Zeigt den anderen den Zwischenstand beim Bauen. */
  draft(actions: Action[]): void;
  nudge(): Promise<void>;
  /** Um Erlaubnis bitten, den eigenen Zug zurückzunehmen; fehlt gegen den Computer. */
  undo?(to: UndoTo): Promise<void>;
  vote?(yes: boolean): Promise<void>;
  /** Zeit pro Zug: anhalten oder weiterlaufen lassen. */
  pause(on: boolean): Promise<void>;
  /** Die Zeit ist um; der Rest des Zugs wird gelost. */
  timeout(actions: Action[]): Promise<void>;
  again(): Promise<void>;
  /** Nur ich gehe, oder der Raum wird für alle gelöscht. Danach geht es ins Hauptmenü. */
  quit(type: 'leave' | 'close'): Promise<void>;
}
