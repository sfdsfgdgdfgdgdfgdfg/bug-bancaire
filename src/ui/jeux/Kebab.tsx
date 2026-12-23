import { useRef, useState } from 'react';
import { Bar, cap, roll, useCountdown, useLoop, type GameProps } from './outils';

const FOOD = [['viande', 'Viande', '#8a3b1e'], ['salade', 'Salade', '#5aa845'], ['tomate', 'Tomate', '#e23d32'], ['oignon', 'Oignon', '#c99ad6'], ['sauce', 'Sauce', '#fff3cf'], ['frites', 'Frites', '#f7b916']] as const;
const NAMES = ['Marcel', 'Tata', 'le facteur', 'un touriste', 'la voisine', 'un monsieur pressé', 'une équipe de judo', 'le maire'];

/** Longueur de départ et maximale, client à partir duquel le ticket s'efface, délai fixe et par ingrédient, bacs mélangés, ingrédients à servir pour 100. */
const LEVELS = [
  { from: 2, max: 5, hideAt: 4, wait: 1, each: 0.42, mix: false, goal: 40 },
  { from: 3, max: 6, hideAt: 1, wait: 0.8, each: 0.32, mix: false, goal: 46 },
  { from: 3, max: 7, hideAt: 0, wait: 0.6, each: 0.27, mix: true, goal: 46 },
  { from: 4, max: 8, hideAt: 0, wait: 0.5, each: 0.21, mix: true, goal: 48 },
];
const shuffle = () => FOOD.map((_, i) => i).sort(() => Math.random() - 0.5);

export function Kebab({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const newOrder = (n: number) => Array.from({ length: Math.min(L.max, L.from + Math.floor(n / 2)) }, () => roll(FOOD.length));
  const [bins, setBins] = useState(() => FOOD.map((_, i) => i));
  const [served, setServed] = useState(0);
  const [order, setOrder] = useState(() => newOrder(0));
  const [done, setDone] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [hidden, setHidden] = useState(false);
  const points = useRef(0);
  const age = useRef(0);
  const { left, add } = useCountdown(40, () => onEnd(cap(points.current)));
  useLoop((dt) => { age.current += dt; if (served >= L.hideAt && !hidden && age.current > L.wait + order.length * L.each) setHidden(true); });
  const tap = (k: number) => {
    if (left <= 0) return;
    if (order[done] !== k) { setWrong(true); setTimeout(() => setWrong(false), 300); setDone(0); setHidden(false); age.current = 0; add(-3); setOrder(newOrder(served)); return; }
    if (done + 1 < order.length) { setDone(done + 1); return; }
    points.current += (100 * order.length) / L.goal;
    setServed(served + 1);
    setOrder(newOrder(served + 1));
    setDone(0);
    setHidden(false);
    if (L.mix) setBins(shuffle());
    age.current = 0;
  };
  return (
    <>
      <Bar left={left} total={40} score={`${served} servis`} />
      <div className={`commande ${wrong ? 'wrong' : ''}`}>
        <p>Pour {NAMES[served % NAMES.length]}</p>
        <ol>{order.map((k, i) => <li key={i} className={i < done ? 'ok' : i === done ? 'now' : ''} style={{ background: hidden && i >= done ? undefined : FOOD[k][2] }}>{hidden && i >= done ? '?' : <span>{FOOD[k][1]}</span>}</li>)}</ol>
      </div>
      <svg className="pain" viewBox="0 0 300 130" aria-hidden="true"><path d="M20 78c0 34 50 48 130 48s130-14 130-48z" fill="#e9b872" /><path d="M20 78c0 34 50 48 130 48 20 0 38-1 54-3C120 118 60 108 40 78z" fill="#d49a4f" />
        {order.slice(0, done).map((k, i) => <path key={i} d={`M${34 + (i % 2) * 6} ${72 - i * 9}q29-13 58 0t58 0 58 0 56 0v12H${34 + (i % 2) * 6}z`} fill={FOOD[k][2]} stroke="#2b0c2922" />)}</svg>
      <div className="bacs">{bins.map((k) => [...FOOD[k], k] as const).map(([id, name, color, k]) => <button key={id} style={{ background: color, color: ['sauce', 'frites', 'oignon'].includes(id) ? '#2b0c29' : id === 'salade' ? '#0d2408' : '#fff' }} onPointerDown={() => tap(k)} onKeyDown={(e) => e.key === 'Enter' && tap(k)}>{name}</button>)}</div>
    </>
  );
}
