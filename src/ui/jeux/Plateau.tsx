import { useEffect, useRef, useState } from 'react';
import { Bar, cap, useLoop, type GameProps } from './outils';
import { newTray, PLATEAU, sway } from './regles';

const TIME = 30;

/** Garder le plateau droit en appuyant du côté opposé à la pente. */
export function Plateau({ tier, onEnd }: GameProps) {
  const L = PLATEAU[tier];
  const tray = useRef(newTray());
  const hand = useRef(0);
  const over = useRef(false);
  const steady = useRef(0);
  const [hud, setHud] = useState({ left: TIME, glasses: L.glasses });
  const glasses = useRef(L.glasses);
  const board = useRef<SVGGElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { const way = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (way) hand.current = e.type === 'keydown' ? way : 0; };
    const free = () => { hand.current = 0; };
    window.addEventListener('keydown', key); window.addEventListener('keyup', key); window.addEventListener('pointerup', free); window.addEventListener('pointercancel', free);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); window.removeEventListener('pointerup', free); window.removeEventListener('pointercancel', free); };
  }, []);
  useLoop((dt, t) => {
    if (over.current) return;
    sway(tray.current, hand.current, tier, dt, t);
    // Bien droit rapporte plein tarif, penché rapporte moins.
    steady.current += dt * (Math.abs(tray.current.angle) < 0.45 ? 1 : 0.5);
    if (Math.abs(tray.current.angle) >= 1) { glasses.current--; tray.current = { ...newTray(), until: t + 1 }; }
    if (board.current) { board.current.setAttribute('transform', `rotate(${tray.current.angle * 32} 150 170)`); board.current.dataset.angle = tray.current.angle.toFixed(3); }
    const left = Math.max(0, TIME - t);
    if (Math.ceil(left) !== hud.left || glasses.current !== hud.glasses) setHud({ left: Math.ceil(left), glasses: glasses.current });
    if (left <= 0 || glasses.current <= 0) { over.current = true; onEnd(cap((steady.current / TIME) * 100 - (L.glasses - glasses.current) * 10)); }
  });
  const push = (way: number) => () => { hand.current = way; };
  return (
    <>
      <Bar left={hud.left} total={TIME} score={`${hud.glasses} verre${hud.glasses > 1 ? 's' : ''}`} />
      <svg className="service" viewBox="0 0 300 260" role="img" aria-label="Plateau en équilibre">
        <rect width="300" height="260" fill="#ffe3df" /><path d="M128 260l8-84h28l8 84z" fill="#14051f" /><circle cx="150" cy="172" r="15" fill="#e8b088" />
        <g ref={board}><rect x="50" y="146" width="200" height="11" fill="#5d6675" /><rect x="40" y="141" width="220" height="7" fill="#8b8b86" />
          {Array.from({ length: hud.glasses }, (_, i) => { const x = 150 + (i - (hud.glasses - 1) / 2) * 62; return <g key={i}><path d={`M${x - 17} 88h34l-5 53h-24z`} fill="#fff" /><path d={`M${x - 15} 104h30l-3 34h-24z`} fill={['#f7b916', '#ff6b5e', '#6fae9d'][i]} /><path d={`M${x + 6} 102l9-28`} stroke="#111" strokeWidth="3" /></g>; })}</g>
      </svg>
      <div className="duo"><button className="tenir" onPointerDown={push(-1)}>‹ Gauche</button><button className="tenir" onPointerDown={push(1)}>Droite ›</button></div>
    </>
  );
}
