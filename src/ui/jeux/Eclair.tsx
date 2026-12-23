import { useEffect, useRef, useState } from 'react';
import { Bar, cap, useCountdown, useLoop, type GameProps } from './outils';

const N = 90;
/** Force des tendances (min, max), bruit, durée d'une tendance (min, max) en secondes, frais à l'achat, part de la courbe à capter pour 100. */
const LEVELS = [
  { trend: [0.005, 0.012], noise: 0.011, time: [1.3, 3.4], fee: 0, goal: 0.72 },
  { trend: [0.004, 0.0095], noise: 0.015, time: [1, 2.7], fee: 0.004, goal: 0.66 },
  { trend: [0.0035, 0.0085], noise: 0.019, time: [0.8, 2.2], fee: 0.006, goal: 0.62 },
  { trend: [0.003, 0.0075], noise: 0.023, time: [0.65, 1.8], fee: 0.008, goal: 0.6 },
];

/** On possède la crypto tant que le doigt appuie. Le score suit le gain, comparé à ce que la courbe offrait. */
export function Eclair({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const [view, setView] = useState({ pts: [100], cash: 100, held: false });
  const g = useRef({ price: 100, trend: 0.1, change: 0, acc: 0, pts: [100], cash: 100, held: false, ups: 0 });
  const { left } = useCountdown(35, () => {
    const s = g.current;
    onEnd(cap(((s.cash / 100 - 1) / Math.max(0.05, Math.exp(s.ups) - 1) / L.goal) * 100));
  });
  const hold = (on: boolean) => { const s = g.current; if (on && !s.held) s.cash *= 1 - L.fee; s.held = on; };
  useEffect(() => {
    const up = () => hold(false);
    const down = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); hold(true); } };
    const release = (e: KeyboardEvent) => e.code === 'Space' && hold(false);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', up);
    window.addEventListener('keydown', down); window.addEventListener('keyup', release);
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', up); window.removeEventListener('keydown', down); window.removeEventListener('keyup', release); };
  }, []);
  useLoop((dt, t) => {
    const s = g.current;
    if (t > 35) return;
    s.acc += dt;
    if (s.acc < 0.08) return;
    s.acc = 0;
    if (t > s.change) { s.trend = (Math.random() < 0.5 ? -1 : 1) * (L.trend[0] + Math.random() * (L.trend[1] - L.trend[0])); s.change = t + L.time[0] + Math.random() * (L.time[1] - L.time[0]); }
    const move = s.trend + (Math.random() - 0.5) * L.noise;
    s.price *= Math.exp(move);
    if (s.trend > 0) s.ups += s.trend;
    if (s.held) s.cash *= Math.exp(move);
    s.pts = [...s.pts, s.price].slice(-N);
    setView({ pts: s.pts, cash: s.cash, held: s.held });
  });
  const lo = Math.min(...view.pts); const hi = Math.max(...view.pts);
  const y = (v: number) => 190 - ((v - lo) / Math.max(1, hi - lo)) * 170;
  const d = view.pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (N - 1)) * 300).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const end = ((view.pts.length - 1) / (N - 1)) * 300;
  const gain = view.cash - 100;
  return (
    <>
      <Bar left={left} total={35} score={`${gain >= 0 ? '+' : '−'}${Math.abs(gain).toFixed(0)} %`} />
      <svg className={`eclair ${view.held ? 'held' : ''}`} viewBox="0 0 320 210" aria-hidden="true"><path d={`${d}L${end} 210L0 210Z`} className="wash" /><path d={d} className="line" /><circle cx={end} cy={y(view.pts[view.pts.length - 1])} r="7" /></svg>
      <button className={`hold ${view.held ? 'on' : ''}`} onPointerDown={() => hold(true)} onContextMenu={(e) => e.preventDefault()}>{view.held ? 'Lâche pour vendre' : 'Appuie pour acheter'}</button>
    </>
  );
}
