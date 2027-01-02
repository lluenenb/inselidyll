import { canTake, type Game } from '../engine/game';
import type { Level } from '../engine/levels';

/** Die Mitspieler vom Computer: Tier und Name gehören zusammen. */
export const CAST: [look: string, name: string][] = [['fox', 'Fritz'], ['hedgehog', 'Igor'], ['otter', 'Otto'], ['bear', 'Bruno'], ['koala', 'Kalle'], ['llama', 'Lotte'], ['penguin', 'Pina'], ['owl', 'Ulla'], ['mouse', 'Mimi'], ['parrot', 'Polly']];

/**
 * Computergegner sitzen in einem Raum wie alle anderen, nur mit einer erfundenen Kennung.
 * Sie verrät die Stufe und hat die Form einer echten, damit die Datenbank sie annimmt.
 */
const LEVELS: Level[] = ['easy', 'medium', 'hard', 'master'];
const MARK = '00000000-0000-4000-8000-0000000';
export const isLevel = (l: unknown): l is Level => LEVELS.includes(l as Level);
export const botId = (level: Level, n: number) => `${MARK}${LEVELS.indexOf(level)}${String(n).padStart(4, '0')}`;
export const levelOf = (member: string): Level | null => (member.startsWith(MARK) ? LEVELS[Number(member[MARK.length])] ?? null : null);
export const botNumber = (member: string) => Number(member.slice(-4));
/** Je Platz die Stufe des Computergegners, bei Menschen `null`. */
export const botsOf = (members: string[]) => members.map(levelOf);

/** Welcher Computergegner muss gerade etwas tun? Sonst −1. */
export const botDue = (g: Game & { bots?: (Level | null)[] }) => (g.over ? -1 : g.players.findIndex((p, i) => !!g.bots?.[i] && (p.building || canTake(g, i))));
