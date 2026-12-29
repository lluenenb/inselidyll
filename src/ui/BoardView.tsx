import { useEffect, useRef, type RefObject } from 'react';
import type { Cell, Stone } from '../engine/landscape';
import { BoardScene, type Insets } from '../scene/BoardScene';
import type { Archipelago } from '../scene/neighbour';
import { hasWebGL } from '../scene/webgl';
import { FlatBoard } from './FlatBoard';

export interface Props {
  cells: Cell[];
  /** Wessen Insel gezeigt wird; beim Umschalten fallen keine Steine vom Himmel. */
  island?: number;
  /** Zu mehreren: alle Inseln am Tisch. Beim Umschalten fliegt die Kamera hinüber. */
  around?: Archipelago | null;
  onVisit?: (island: number) => void;
  /** Tageszeit von 0 (Morgen) bis 1 (Abend). */
  time: number;
  insets?: Insets;
  highlights?: number[];
  settling?: boolean;
  ghost?: { cell: number; stone: Stone } | null;
  spin?: boolean;
  onTap?: (cell: number) => void;
  onHover?: (cell: number | null) => void;
  /** Gerade gesetzte Steine, die man noch verschieben kann. */
  movable?: number[];
  /** Alle Felder, von denen man einen Stein wegziehen kann. */
  loose?: number[];
  building?: boolean;
  grab?: Pick<BoardScene, 'onGrab' | 'onDrag' | 'onDrop'>;
  sceneRef?: RefObject<BoardScene | null>;
}

function SceneBoard({ cells, island = 0, around = null, onVisit, time, insets, highlights, settling = false, ghost, spin, onTap, onHover, movable, loose, building = false, grab, sceneRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BoardScene | null>(null);

  useEffect(() => {
    const s = new BoardScene(host.current!, spin);
    scene.current = s;
    if (sceneRef) sceneRef.current = s;
    if (location.hash.startsWith('#debug')) Object.assign(window, { hexenhain: s });
    return () => { s.dispose(); scene.current = null; if (sceneRef) sceneRef.current = null; };
  }, [spin, sceneRef]);

  useEffect(() => { scene.current!.onTap = onTap ?? (() => {}); scene.current!.onHover = onHover ?? (() => {}); scene.current!.onVisit = onVisit ?? (() => {});
    if (grab) Object.assign(scene.current!, grab, { building, canGrab: (c: number) => !!loose?.includes(c) }); });
  useEffect(() => scene.current!.setTime(time), [time]);
  useEffect(() => { if (insets) scene.current!.setInsets(insets); }, [insets]);
  const last = useRef(island);
  // Erst die Nachbarn umstellen, dann die neue Insel in die Mitte, alles vor dem nächsten Bild.
  useEffect(() => scene.current!.setArchipelago(around), [around]);
  useEffect(() => { scene.current!.setBoard(cells, last.current === island); last.current = island; }, [cells, island]);
  const marked = (highlights ?? []).join();
  const marks = (movable ?? []).join();
  useEffect(() => {
    const list = (s: string) => (s ? s.split(',').map(Number) : []);
    scene.current!.setHighlights(list(marked), settling, list(marks));
  }, [marked, marks, settling, cells]);
  useEffect(() => scene.current!.setGhost(ghost?.cell ?? null, ghost?.stone ?? null), [ghost?.cell, ghost?.stone, cells]);

  return <div className="board" ref={host} />;
}

/** Ohne 3D-Grafik (alte Geräte, gesperrtes WebGL) bleibt das Spiel mit einer flachen Karte spielbar. */
export const BoardView = hasWebGL ? SceneBoard : FlatBoard;
