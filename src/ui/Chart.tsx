import { useEffect, useRef, useState } from 'react';
import { clock } from '../engine';
import { price } from './format';

interface Props { history: number[]; /** Seconde de jeu du premier point. */ from: number; span: number; label: string }

const H = 170;

/** Courbe de prix d'une seule série, avec lecture au doigt ou au clavier. */
export function Chart({ history, from, span, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(358);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const start = Math.max(0, history.length - span);
  const pts = history.slice(start);
  const lo = Math.min(...pts); const hi = Math.max(...pts);
  // Un minimum d'amplitude empêche les stables de paraître aussi agitées que les autres.
  const pad = Math.max((hi - lo) * 0.08, hi * 0.004);
  const min = lo - pad; const max = hi + pad;
  const right = w - 8;
  const x = (i: number) => (pts.length < 2 ? right : (i / (pts.length - 1)) * right);
  const y = (v: number) => 14 + (1 - (v - min) / (max - min)) * (H - 28);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const last = pts.length - 1;
  const at = hover === null ? null : Math.min(last, hover);
  const c = at === null ? null : clock(from + start + at);

  const move = (clientX: number) => {
    const r = box.current!.getBoundingClientRect();
    setHover(Math.max(0, Math.min(last, Math.round(((clientX - r.left) / right) * last))));
  };

  return (
    <div className="chart" ref={box} tabIndex={0} role="img"
      aria-label={`${label} : ${price(pts[last])}. Plus bas ${price(lo)}, plus haut ${price(hi)}.`}
      onPointerDown={(e) => move(e.clientX)} onPointerMove={(e) => move(e.clientX)}
      onPointerLeave={() => setHover(null)} onPointerUp={(e) => e.pointerType !== 'mouse' && setHover(null)} onPointerCancel={() => setHover(null)}
      onBlur={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        setHover((h) => Math.max(0, Math.min(last, (h ?? last) + (e.key === 'ArrowLeft' ? -1 : 1))));
      }}>
      <svg width={w} height={H} aria-hidden="true">
        <g className="grid"><path d={`M0 ${y(hi)}H${w}M0 ${y(lo)}H${w}`} /></g>
        <path className="wash" d={`${d}L${x(last)} ${H}L0 ${H}Z`} />
        <path className="line" d={d} />
        <text x="0" y={y(hi) - 4}>{price(hi)}</text>
        <text x="0" y={y(lo) + 13}>{price(lo)}</text>
        {at !== null && <path className="cross" d={`M${x(at)} 0V${H}`} />}
        <circle className="tip" cx={x(at ?? last)} cy={y(pts[at ?? last])} r="5" />
      </svg>
      {at !== null && c && (
        <output style={{ left: Math.max(0, Math.min(w - 132, x(at) - 66)) }}><b>{price(pts[at])}</b><span>{c.dayName} {c.label}</span></output>
      )}
    </div>
  );
}

export function Spark({ history }: { history: number[] }) {
  const pts = history.slice(-60);
  const lo = Math.min(...pts); const span = Math.max(Math.max(...pts) - lo, lo * 0.01);
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, pts.length - 1)) * 60).toFixed(1)} ${(22 - ((v - lo) / span) * 20).toFixed(1)}`).join('');
  return <svg className="spark" viewBox="0 0 60 24" aria-hidden="true"><path d={d} /></svg>;
}
