import { canTake, type Game } from '../engine/game';

/** Zugzeit eines Raums. Gezählt wird mit der Uhr des Servers. */
export interface Clock {
  seconds: number;
  /** Bis wann jede Person fertig sein muss (Millisekunden), `null` solange sie nichts zu tun hat. */
  ends: (number | null)[];
  /** Zeitpunkt der Pause und wer sie gedrückt hat; `by` ist −1, wenn das Spiel selbst angehalten hat. */
  paused: { at: number; by: number } | null;
}

export const MIN_SECONDS = 10, MAX_SECONDS = 600;
/** Kleine Zugabe für den Weg zum Handy. */
const LEAD_MS = 1000;
/** Die eigene Person schickt ihren Stand bei null selbst; erst danach dürfen andere den Zug beenden. */
export const OTHERS_WAIT_MS = 3000;
/** Hat so lange niemand reagiert, war niemand da: dann lieber anhalten als blind weiterspielen. */
export const ABANDONED_MS = 45_000;

export const validSeconds = (s: unknown): number | null => (typeof s === 'number' && Number.isFinite(s) && s > 0 ? Math.round(Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, s))) : null);
export const isActive = (g: Game, who: number) => !g.over && (g.players[who].building || canTake(g, who));

export const newClock = (g: Game, seconds: number, now: number): Clock => runClock(g, { seconds, ends: g.players.map(() => null), paused: null }, now);

/** Startet die Zeit für alle, die neu dran sind. `done` hat gerade einen Zug beendet und bekommt beim nächsten neue Zeit. */
export function runClock(g: Game, c: Clock, now: number, done = -1): Clock {
  return { ...c, ends: g.players.map((_, i) => (isActive(g, i) ? (i !== done && c.ends[i]) || now + c.seconds * 1000 + LEAD_MS : null)) };
}

export const pauseClock = (c: Clock, by: number, now: number): Clock => (c.paused ? c : { ...c, paused: { at: now, by } });
export const resumeClock = (c: Clock, now: number): Clock => (c.paused ? { ...c, paused: null, ends: c.ends.map((e) => e && e + now - c.paused!.at) } : c);
/** Alle, die dran sind, bekommen die volle Zeit zurück. */
export const refillClock = (c: Clock, now: number): Clock => ({ ...c, ends: c.ends.map((e) => e && now + c.seconds * 1000 + LEAD_MS) });
