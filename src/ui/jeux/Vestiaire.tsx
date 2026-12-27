import { useRef, useState } from 'react';
import { Bar, cap, useCountdown, useLoop, type GameProps } from './outils';

/** Affaires à retenir, secondes pour regarder, échanges après coup, demandes par tournée, bonnes réponses pour 100. */
const LEVELS = [
  { hooks: 4, look: 3, swaps: 0, asks: 3, goal: 14 }, { hooks: 6, look: 3.6, swaps: 0, asks: 3, goal: 13 },
  { hooks: 9, look: 5, swaps: 1, asks: 4, goal: 12 }, { hooks: 9, look: 3.6, swaps: 2, asks: 4, goal: 12 },
];
const THINGS = ['manteau', 'chapeau', 'parapluie'] as const;
const COLORS = [['rouge', '#d6402b'], ['bleu', '#2f6fd0'], ['vert', '#08764f'], ['jaune', '#f7b916'], ['noir', '#22262e']] as const;
interface Thing { kind: number; color: number }
type Phase = 'look' | 'swap' | 'ask';

function Item({ x }: { x: Thing }) {
  const c = COLORS[x.color][1];
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      {x.kind === 0 && <><path d="M22 10h16l14 12-6 9-5-4v27H19V27l-5 4-6-9z" fill={c} /><path d="M30 12v42" stroke="#fff" strokeWidth="2" /><path d="M24 10l6 8 6-8" fill="#fff" /></>}
      {x.kind === 1 && <><path d="M17 38V20c0-6 26-6 26 0v18z" fill={c} /><ellipse cx="30" cy="39" rx="25" ry="7" fill={c} /><path d="M17 31h26v6H17z" fill="#fff" /></>}
      {x.kind === 2 && <><path d="M6 31C8 4 52 4 54 31q-6-6-12 0-6-6-12 0-6-6-12 0-6-6-12 0z" fill={c} /><path d="M30 28v20q0 7 7 7 5 0 5-6" fill="none" stroke="#8a5a00" strokeWidth="3.5" /></>}
    </svg>
  );
}

/** Retenir où chaque client a laissé ses affaires. */
export function Vestiaire({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const deal = (): Thing[] => THINGS.flatMap((_, kind) => COLORS.map((__, color) => ({ kind, color }))).sort(() => Math.random() - 0.5).slice(0, L.hooks);
  const [things, setThings] = useState(deal);
  const [phase, setPhase] = useState<Phase>('look');
  const [asked, setAsked] = useState<number[]>([]);
  const [swap, setSwap] = useState<number[]>([]);
  const [shown, setShown] = useState<{ i: number; ok: boolean } | null>(null);
  const [good, setGood] = useState(0);
  const points = useRef(0);
  const timer = useRef(0);
  const moves = useRef(L.swaps);
  const { left } = useCountdown(50, () => onEnd(cap(points.current)));
  const ask = () => { setSwap([]); setAsked(things.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, L.asks)); setPhase('ask'); };
  const mix = () => { const [a, b] = things.map((_, i) => i).sort(() => Math.random() - 0.5); setSwap([a, b]); setPhase('swap'); timer.current = 0; moves.current--; };
  useLoop((dt) => {
    if (left <= 0) return;
    timer.current += dt;
    if (phase === 'look' && timer.current > L.look) { if (moves.current > 0) mix(); else ask(); }
    if (phase === 'swap' && timer.current > 1.3) {
      const [a, b] = swap; const next = things.slice(); [next[a], next[b]] = [next[b], next[a]];
      setThings(next);
      if (moves.current > 0) mix(); else { setSwap([]); setPhase('ask'); setAsked(next.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, L.asks)); }
    }
  });
  const target = things[asked[0]];
  const tap = (i: number) => {
    if (left <= 0 || phase !== 'ask' || shown) return;
    const ok = i === asked[0];
    points.current = Math.max(0, points.current + (100 / L.goal) * (ok ? 1 : -0.6));
    if (ok) setGood(good + 1);
    setShown({ i: asked[0], ok });
    setTimeout(() => {
      setShown(null);
      if (asked.length > 1) setAsked(asked.slice(1));
      else { setThings(deal()); setAsked([]); setPhase('look'); timer.current = 0; moves.current = L.swaps; }
    }, ok ? 320 : 800);
  };
  return (
    <>
      <Bar left={left} total={50} score={`${good} rendu${good > 1 ? 's' : ''}`} />
      <p className={`verdict demande ${shown && !shown.ok ? 'down' : ''}`} aria-live="polite">{phase === 'look' ? 'Regarde bien' : phase === 'swap' ? 'Ces deux-là changent de place' : shown && !shown.ok ? 'C’était ici' : target && `Le ${THINGS[target.kind]} ${COLORS[target.color][0]}`}</p>
      <div className="pateres" style={{ gridTemplateColumns: `repeat(${L.hooks === 4 ? 2 : 3}, 1fr)` }} data-want={phase === 'ask' ? asked[0] : -1}>{things.map((x, i) => { const seen = phase === 'look' || shown?.i === i; return (
        <button key={i} className={swap.includes(i) ? 'bouge' : shown?.i === i ? (shown.ok ? 'juste' : 'rate') : ''} onClick={() => tap(i)} aria-label={seen ? `${THINGS[x.kind]} ${COLORS[x.color][0]}` : `Patère ${i + 1}`}>{seen ? <Item x={x} /> : <span>{i + 1}</span>}</button>); })}</div>
    </>
  );
}
