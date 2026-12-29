import { center, HEXES } from '../engine/board';
import type { Stone } from '../engine/landscape';
import { STONE_COLOR, STONE_NAME } from './icons';
import type { Props } from './BoardView';

const HEX = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return `${Math.cos(a) * 0.55},${Math.sin(a) * 0.55}`; }).join(' ');
const X = HEXES.map((h) => center(h).x), Z = HEXES.map((h) => center(h).z);
const box = [Math.min(...X) - 0.7, Math.min(...Z) - 0.7, Math.max(...X) - Math.min(...X) + 1.4, Math.max(...Z) - Math.min(...Z) + 1.4];

/** Die Insel von oben, für Geräte ohne 3D-Grafik. Bedient wird nur durch Antippen. */
export function FlatBoard({ cells, insets, highlights = [], onTap, spin }: Props) {
  const label = (stack: Stone[], i: number) => `Feld ${i + 1}: ${stack.map((s) => STONE_NAME[s]).join(', ') || 'leer'}`;
  return (
    <div className="board flat" style={insets && { top: insets.top, bottom: insets.bottom }}>
      {!spin && <p>Dein Browser zeigt gerade kein 3D. Du kannst mit dieser Karte trotzdem spielen.</p>}
      <svg viewBox={box.join(' ')}>
        {cells.map((c, i) => <g key={i} transform={`translate(${X[i]} ${Z[i]})`} role="button" aria-label={label(c.stack, i) + (c.animal ? ', bewohnt' : '')} onClick={() => onTap?.(i)}>
          <polygon points={HEX} className={highlights.includes(i) ? 'target' : ''} />
          {c.stack.map((s, n) => <circle key={n} r={0.36 - n * 0.1} fill={STONE_COLOR[s]} stroke="#ffffff66" strokeWidth={0.02} />)}
          {c.animal && <circle r="0.09" className="lives" />}
        </g>)}
      </svg>
    </div>
  );
}
