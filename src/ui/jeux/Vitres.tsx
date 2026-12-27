import { useRef, useState, type PointerEvent } from 'react';
import { Bar, cap, roll, useCountdown, type GameProps } from './outils';

const COLS = 7; const ROWS = 8;
/** Passages pour une saleté tenace et leur part, autocollants à ne pas toucher, vitres pour 100. */
const LEVELS = [
  { hard: 0.05, passes: 2, stickers: 0, goal: 7 }, { hard: 0.18, passes: 2, stickers: 2, goal: 8 },
  { hard: 0.28, passes: 3, stickers: 4, goal: 8 }, { hard: 0.38, passes: 3, stickers: 6, goal: 8 },
];
type Cell = number | 'autocollant';

/** Frotter la vitre du doigt jusqu'à ce qu'elle brille. */
export function Vitres({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const fresh = (): Cell[] => {
    const cells: Cell[] = Array.from({ length: COLS * ROWS }, () => (Math.random() < L.hard ? L.passes : 1));
    for (let n = 0; n < L.stickers;) { const i = roll(cells.length); if (cells[i] !== 'autocollant') { cells[i] = 'autocollant'; n++; } }
    return cells;
  };
  const [cells, setCells] = useState(fresh);
  const live = useRef(cells);
  const total = useRef(cells.filter((c) => c !== 'autocollant').length);
  const done = useRef(0);
  const from = useRef<{ x: number; y: number; cell: number } | null>(null);
  const [torn, setTorn] = useState(-1);
  const share = () => 1 - live.current.filter((c) => c !== 'autocollant' && c > 0).length / total.current;
  const { left, add } = useCountdown(40, () => onEnd(cap(((done.current + share()) / L.goal) * 100)));
  const wipe = (i: number) => {
    const c = live.current[i];
    if (c === 'autocollant') { add(-1.5); setTorn(i); setTimeout(() => setTorn(-1), 300); return; }
    if (!c) return;
    const next = live.current.slice();
    next[i] = c - 1;
    live.current = next;
    if (next.every((x) => x === 0 || x === 'autocollant')) {
      done.current++;
      live.current = fresh();
      total.current = live.current.filter((x) => x !== 'autocollant').length;
      from.current = null;
    }
    setCells(live.current);
  };
  const rub = (e: PointerEvent<HTMLDivElement>) => {
    if (left <= 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * COLS; const y = ((e.clientY - r.top) / r.height) * ROWS;
    const start = from.current;
    // Un doigt rapide saute des cases entre deux mesures : on parcourt le trait.
    const steps = start ? Math.max(1, Math.ceil(Math.hypot(x - start.x, y - start.y) * 3)) : 1;
    let cell = start?.cell ?? -1;
    for (let k = 1; k <= steps; k++) {
      const px = start ? start.x + ((x - start.x) * k) / steps : x; const py = start ? start.y + ((y - start.y) * k) / steps : y;
      const at = px >= 0 && py >= 0 && px < COLS && py < ROWS ? Math.floor(py) * COLS + Math.floor(px) : -1;
      if (at !== cell && at >= 0) wipe(at);
      cell = at;
    }
    from.current = { x, y, cell };
  };
  return (
    <>
      <Bar left={left} total={40} score={`${done.current} vitre${done.current > 1 ? 's' : ''}`} />
      <div className="vitre" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, aspectRatio: `${COLS} / ${ROWS}` }} role="img" aria-label="Vitre sale à frotter"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = null; rub(e); }} onPointerMove={(e) => { if (from.current || e.buttons) rub(e); }} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
        {cells.map((c, i) => <i key={i} className={c === 'autocollant' ? `colle ${torn === i ? 'torn' : ''}` : c > 1 ? 'tenace' : c === 1 ? 'sale' : ''} />)}
      </div>
      <p className="quiet">{L.stickers ? 'Contourne les autocollants rouges. ' : ''}Les taches foncées demandent {L.passes} passages.</p>
    </>
  );
}
