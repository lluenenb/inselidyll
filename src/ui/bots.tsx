import { useState } from 'react';
import type { Level } from '../engine/levels';

/** Die Mitspieler vom Computer: Tier und Name gehören zusammen. */
const CAST: [string, string][] = [['fox', 'Fritz'], ['hedgehog', 'Igor'], ['otter', 'Otto'], ['bear', 'Bruno'], ['koala', 'Kalle'], ['llama', 'Lotte'], ['penguin', 'Pina'], ['owl', 'Ulla'], ['mouse', 'Mimi'], ['parrot', 'Polly']];
export interface Bots { names: string[]; looks: string[]; level: Level }
export interface BotChoice { count: number; level: Level }
export const LEVELS: { id: Level; name: string; text: string }[] = [
  { id: 'easy', name: 'Leicht', text: 'Übersehen viel und nehmen selten ein Tier.' },
  { id: 'medium', name: 'Mittel', text: 'Nehmen, was sofort am meisten bringt.' },
  { id: 'hard', name: 'Schwer', text: 'Bereiten Lebensräume über mehrere Züge vor.' },
  { id: 'master', name: 'Meister', text: 'Denken ihre besten Züge mehrere Runden voraus.' },
];

/** Stellt den Tisch zusammen; niemand hat dasselbe Tier wie du. */
export function castBots({ count, level }: BotChoice, name: string, look: string): Bots {
  const cast = CAST.filter(([l]) => l !== look).map((c) => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, count).map(({ c }) => c);
  return { names: [name || 'Du', ...cast.map(([, n]) => n)], looks: [look, ...cast.map(([l]) => l)], level };
}

const KEY = 'inselidyll.gegner.v1';
export function loadBotChoice(): BotChoice {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as BotChoice | null;
    if (c && c.count >= 0 && c.count <= 4 && LEVELS.some((l) => l.id === c.level)) return c;
  } catch { /* dann die Vorgabe */ }
  return { count: 0, level: 'medium' };
}

/** Anzahl und Stärke der Computergegner. */
export function BotPicker() {
  const [choice, setChoice] = useState(loadBotChoice);
  const choose = (c: BotChoice) => { setChoice(c); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* gilt dann nur jetzt */ } };
  return <section className="time bots" aria-label="Computergegner">
    <h2>Computergegner</h2>
    <div className="time-row">{[0, 1, 2, 3, 4].map((n) => <button type="button" key={n} aria-pressed={choice.count === n} className={choice.count === n ? 'selected' : ''} onClick={() => choose({ ...choice, count: n })}>{n || 'Keine'}</button>)}</div>
    {choice.count > 0 && <><div className="time-row">{LEVELS.map((l) => <button type="button" key={l.id} aria-pressed={choice.level === l.id} className={choice.level === l.id ? 'selected' : ''} onClick={() => choose({ ...choice, level: l.id })}>{l.name}</button>)}</div>
      <p>{LEVELS.find((l) => l.id === choice.level)!.text}</p></>}
  </section>;
}
