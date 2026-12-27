import { useRef, useState, type CSSProperties } from 'react';
import { Bar, cap, useCountdown, type GameProps } from './outils';
import { flow, newPipes, PLOMBERIE, turn } from './regles';

const ENDS = ['M50 50V0', 'M50 50H100', 'M50 50V100', 'M50 50H0'];

/** Tourner les tuyaux pour amener l'eau jusqu'à la sortie. */
export function Plomberie({ tier, onEnd }: GameProps) {
  const L = PLOMBERIE[tier];
  const [pipes, setPipes] = useState(() => newPipes(L.size));
  const [solved, setSolved] = useState(false);
  const fixed = useRef(0);
  const { left } = useCountdown(60, () => onEnd(cap((fixed.current / L.goal) * 100)));
  const { wet } = flow(pipes, L.size);
  const tap = (i: number) => {
    if (left <= 0 || solved) return;
    const next = pipes.slice();
    next[i] = turn(next[i]);
    setPipes(next);
    if (!flow(next, L.size).done) return;
    fixed.current++;
    setSolved(true);
    setTimeout(() => {
      if (fixed.current >= L.goal) { onEnd(100); return; }
      setPipes(newPipes(L.size)); setSolved(false);
    }, 500);
  };
  return (
    <>
      <Bar left={left} total={60} score={`${fixed.current} fuite${fixed.current > 1 ? 's' : ''} sur ${L.goal}`} />
      <div className="tuyaux" data-pipes={pipes.join(',')} style={{ gridTemplateColumns: `repeat(${L.size}, 1fr)`, '--n': L.size } as CSSProperties}>{pipes.map((m, i) => (
        <button key={i} onPointerDown={() => tap(i)} onKeyDown={(e) => e.key === 'Enter' && tap(i)} aria-label={`Tuyau ${i + 1}${wet.has(i) ? ', plein d’eau' : ''}`}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><path d={ENDS.filter((_, d) => m & (1 << d)).join('')} stroke={wet.has(i) ? '#2f6fd0' : '#8b8b86'} strokeWidth="28" fill="none" /><circle cx="50" cy="50" r="14" fill={wet.has(i) ? '#2f6fd0' : '#8b8b86'} /></svg></button>))}</div>
      <p className={`verdict ${solved ? 'up' : ''}`}>{solved ? 'Ça coule' : 'Du bleu, en haut à gauche, au jaune, en bas à droite'}</p>
    </>
  );
}
