import { useRef, useState } from 'react';
import { Bar, cap, useCountdown, useLoop, type GameProps } from './outils';

const W = 320; const H = 380; const FLOOR = 28;
/** Largeur de départ, vitesse et accélération par étage, tolérance d'une pose parfaite, essais, étages pour 100. */
const LEVELS = [
  { width: 170, speed: 110, gain: 5, slack: 9, lives: 3, goal: 14 }, { width: 150, speed: 150, gain: 7, slack: 7, lives: 3, goal: 18 },
  { width: 130, speed: 190, gain: 9, slack: 5, lives: 2, goal: 21 }, { width: 110, speed: 230, gain: 11, slack: 4, lives: 2, goal: 24 },
];
const PAINT = ['#ffd24a', '#ff6b5e', '#8fd4f5', '#f7b916', '#6fae9d'];

/** Lâcher chaque étage au bon moment : ce qui dépasse est perdu. */
export function Chantier({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const [floors, setFloors] = useState([{ x: (W - L.width) / 2, w: L.width }]);
  const [lives, setLives] = useState(L.lives);
  const [note, setNote] = useState('');
  const over = useRef(false);
  const block = useRef({ x: 0, way: 1 });
  const shape = useRef<SVGGElement>(null);
  const built = floors.length - 1;
  const top = floors[built];
  const finish = (n: number) => { if (over.current) return; over.current = true; onEnd(cap((n / L.goal) * 100)); };
  const { left } = useCountdown(45, () => finish(built));
  useLoop((dt) => {
    if (over.current) return;
    const b = block.current;
    b.x += b.way * (L.speed + built * L.gain) * dt;
    if (b.x < 0) { b.x = 0; b.way = 1; }
    if (b.x > W - top.w) { b.x = W - top.w; b.way = -1; }
    shape.current?.setAttribute('transform', `translate(${b.x} 0)`);
  });
  const drop = () => {
    if (over.current) return;
    const { x } = block.current;
    const gap = Math.abs(x - top.x);
    if (gap >= top.w) {
      if (lives <= 1) { setLives(0); finish(built); return; }
      setLives(lives - 1); setNote('À côté'); return;
    }
    const perfect = gap <= L.slack;
    const next = perfect ? top : { x: Math.max(x, top.x), w: top.w - gap };
    setNote(perfect ? 'Parfait' : '');
    setFloors([...floors, next]);
    block.current = { x: built % 2 ? 0 : W - next.w, way: built % 2 ? 1 : -1 };
    if (built + 1 >= L.goal) finish(built + 1);
  };
  const lift = Math.max(0, floors.length - 7) * FLOOR;
  const y = (i: number) => H - 30 - (i + 1) * FLOOR + lift;
  const windows = (w: number) => Array.from({ length: Math.floor((w - 8) / 24) }, (_, k) => k);
  return (
    <>
      <Bar left={left} total={45} score={`${built} étage${built > 1 ? 's' : ''}, ${lives} essai${lives > 1 ? 's' : ''}`} />
      <svg className="immeuble" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Immeuble de ${built} étages`} data-top={top.x} onPointerDown={drop}>
        <rect width={W} height={H} fill="#cdeefa" /><rect y={H - 30 + lift} width={W} height="30" fill="#8b8b86" />
        {floors.map((f, i) => y(i) < H && <g key={i} transform={`translate(${f.x} ${y(i)})`}><rect width={f.w} height={FLOOR} fill={PAINT[i % PAINT.length]} /><rect width={f.w} height="4" fill="#0002" />{windows(f.w).map((k) => <rect key={k} x={10 + k * 24} y="9" width="13" height="12" fill="#fff" />)}</g>)}
        <g ref={shape}><path d={`M${top.w / 2} 0V${y(floors.length) - 26}`} stroke="#111" strokeWidth="3" /><path d={`M6 ${y(floors.length) - 14}L${top.w / 2} ${y(floors.length) - 28}L${top.w - 6} ${y(floors.length) - 14}`} fill="none" stroke="#111" strokeWidth="2.5" /><rect y={y(floors.length) - 14} width={top.w} height={FLOOR} fill={PAINT[floors.length % PAINT.length]} /></g>
        <text x={W / 2} y="40" fontSize="22" fontWeight="700" textAnchor="middle" fill="#111">{note}</text>
      </svg>
      <button className="primary" onPointerDown={drop} onKeyDown={(e) => e.key === 'Enter' && drop()}>Lâcher l’étage</button>
    </>
  );
}
