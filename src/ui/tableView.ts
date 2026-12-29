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
  again(): Promise<void>;
}
/** Jede Person bekommt ein Tier als Zeichen. */
export const AVATARS = ['frog', 'squirrel', 'raccoon', 'hare', 'kingfisher'];
