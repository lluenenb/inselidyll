import { useEffect, useMemo, useRef, useState } from 'react';
import { botFinish } from '../engine/bot';
import { adoptLate, apply, canTake, newGame, type Action, type Game } from '../engine/game';
import { levelTurn } from '../engine/levels';
import { GameScreen } from './GameScreen';
import { saveSession, type Session } from './storage';
import type { Table } from './tableView';

/** Tempo der Computergegner in Millisekunden: überlegen, setzen, abgeben. */
const THINK = 900, STEP = 520, REST = 650;
const play = (g: Game, who: number, actions: Action[]) => actions.reduce((s, a) => apply(s, who, a) ?? s, g);
/** Wer vom Computer gerade etwas tun muss, sonst -1. */
const botDue = (g: Game) => (g.over ? -1 : g.players.findIndex((p, i) => i > 0 && (p.building || canTake(g, i))));

/** Partie gegen den Computer. Sie sieht aus wie ein Online-Raum, läuft aber ganz auf diesem Gerät. */
export function BotGame({ start, onMenu }: { start: Session; onMenu: () => void }) {
  const bots = start.bots!;
  const [game, setGame] = useState(start.base);
  const [shown, setShown] = useState<Action[]>([]);
  const mine = useRef(start.actions);
  const plan = useRef<Action[] | null>(null);
  const save = (base: Game) => saveSession(base.over ? null : { base, actions: mine.current, bots });
  const put = (g: Game) => { setShown([]); setGame(g); save(g); };
  const think = (g: Game, who: number) => (g.players[who].building ? botFinish(g, who) : levelTurn(g, who, bots.level, Math.random));

  // Ein Schritt nach dem anderen, damit man zusehen kann.
  const who = botDue(game);
  useEffect(() => {
    if (who < 0) return;
    const p = game.players[who];
    const t = setTimeout(() => {
      const next = plan.current ??= think(game, who);
      if (!p.building) { plan.current = next.slice(1); put(play(game, who, next.slice(0, 1))); return; }
      const a = next[shown.length];
      if (a.type !== 'finish') setShown([...shown, a]);
      else { plan.current = null; put(play(game, who, next)); }
    }, !p.building ? THINK : plan.current && plan.current[shown.length]?.type === 'finish' ? REST : STEP);
    return () => clearTimeout(t);
  }, [game, shown, who]);

  /** Alle Computerzüge auf einmal, bis man selbst wieder dran ist. */
  const skip = () => {
    let g = game, due = who;
    while (due >= 0) {
      const rest = due === who && plan.current ? plan.current : think(g, due);
      g = play(g, due, rest);
      due = botDue(g);
    }
    plan.current = null;
    put(g);
  };

  const room = useMemo(() => ({ code: '', version: 0, status: game.over ? 'over' as const : 'playing' as const, names: bots.names, looks: bots.looks, me: 0, changed: Date.now(), game: { ...game, draft: shown.length ? shown : undefined } }), [game, shown, bots]);
  const move = async (actions: Action[]) => { mine.current = []; put(play(game, 0, actions)); };
  const table: Table = {
    room, bots: true, skip: who >= 0 ? skip : undefined,
    take: (display, card) => move([{ type: 'take', display, card }]),
    adopt: async (card, actions) => { const g = adoptLate(game, 0, card, actions); if (g) put(g); },
    finish: (actions) => move([...actions, { type: 'finish' }]),
    draft: (actions) => { mine.current = actions; save(game); },
    again: async () => { mine.current = []; plan.current = null; put(newGame(bots.names.length, Math.floor(Math.random() * 2 ** 31), 'turns', game.packs, game.only, game.land)); },
    nudge: async () => {}, pause: async () => {}, timeout: async () => {}, quit: async () => {},
  };
  return <GameScreen start={start} table={table} onMenu={onMenu} onNew={onMenu} />;
}
