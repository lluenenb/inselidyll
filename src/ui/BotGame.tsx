import { useEffect, useMemo, useRef, useState } from 'react';
import { adoptLate, apply, canTake, newGame, type Action, type Game } from '../engine/game';
import { askBot } from './askBot';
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
  const [skipping, setSkipping] = useState(false);
  const gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  // Ein Schritt nach dem anderen, damit man zusehen kann.
  const who = botDue(game);
  useEffect(() => {
    if (who < 0 || skipping) return;
    let live = true;
    const p = game.players[who], planned = plan.current;
    const wait = new Promise<void>((done) => setTimeout(done, !p.building ? THINK : planned?.[shown.length]?.type === 'finish' ? REST : STEP));
    void Promise.all([planned ?? askBot(game, who, bots.level), wait]).then(([next]) => {
      if (!live) return;
      if (!p.building) { plan.current = next.slice(1); put(play(game, who, next.slice(0, 1))); return; }
      plan.current = next;
      const a = next[shown.length];
      if (a.type !== 'finish') setShown([...shown, a]);
      else { plan.current = null; put(play(game, who, next)); }
    });
    return () => { live = false; };
  }, [game, shown, who, skipping]);

  /** Alle Computerzüge auf einmal, bis man selbst wieder dran ist. */
  const skip = async () => {
    setSkipping(true);
    let g = game, due = who, ready = plan.current;
    plan.current = null;
    while (due >= 0) {
      const next = ready ?? await askBot(g, due, bots.level);
      if (gone.current) return;
      ready = null;
      g = play(g, due, next);
      due = botDue(g);
    }
    put(g);
    setSkipping(false);
  };

  const room = useMemo(() => ({ code: '', version: 0, status: game.over ? 'over' as const : 'playing' as const, names: bots.names, looks: bots.looks, me: 0, changed: Date.now(), game: { ...game, draft: shown.length ? shown : undefined } }), [game, shown, bots]);
  const move = async (actions: Action[]) => { mine.current = []; put(play(game, 0, actions)); };
  const table: Table = {
    room, bots: true, skip: who >= 0 && !skipping ? () => void skip() : undefined,
    take: (display, card) => move([{ type: 'take', display, card }]),
    adopt: async (card, actions) => { const g = adoptLate(game, 0, card, actions); if (g) put(g); },
    finish: (actions) => move([...actions, { type: 'finish' }]),
    draft: (actions) => { mine.current = actions; save(game); },
    again: async () => { mine.current = []; plan.current = null; put(newGame(bots.names.length, Math.floor(Math.random() * 2 ** 31), 'turns', game.packs, game.only, game.land)); },
    nudge: async () => {}, pause: async () => {}, timeout: async () => {}, quit: async () => {},
  };
  return <GameScreen start={start} table={table} onMenu={onMenu} onNew={onMenu} />;
}
