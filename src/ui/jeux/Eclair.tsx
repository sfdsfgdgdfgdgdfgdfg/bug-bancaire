import { useEffect, useRef, useState } from 'react';
import { Bar, cap, useCountdown, useLoop, type GameProps } from './outils';

const N = 90;

/** On possède la crypto tant que le doigt appuie. Le score suit le gain, comparé à ce que la courbe offrait. */
export function Eclair({ onEnd }: GameProps) {
  const [view, setView] = useState({ pts: [100], cash: 100, held: false });
  const g = useRef({ price: 100, trend: 0.1, change: 0, acc: 0, pts: [100], cash: 100, held: false, ups: 0 });
  const { left } = useCountdown(35, () => {
    const s = g.current;
    onEnd(cap(((s.cash / 100 - 1) / Math.max(0.05, Math.exp(s.ups) - 1)) * 135));
  });
  const hold = (on: boolean) => { g.current.held = on; };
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
    if (t > s.change) { s.trend = (Math.random() < 0.5 ? -1 : 1) * (0.004 + Math.random() * 0.007); s.change = t + 1.1 + Math.random() * 2.2; }
    const move = s.trend + (Math.random() - 0.5) * 0.012;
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
      <button className={`hold ${view.held ? 'on' : ''}`} onPointerDown={() => hold(true)} onContextMenu={(e) => e.preventDefault()}>{view.held ? 'Tu possèdes. Lâche pour vendre' : 'Appuie et garde appuyé'}</button>
    </>
  );
}
