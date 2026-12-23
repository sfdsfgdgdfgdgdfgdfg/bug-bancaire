import { useRef, useState } from 'react';
import { Bar, cap, roll, useCountdown, useLoop, type GameProps } from './outils';

type Cell = { kind: 'bug' | 'gold' | 'agent'; until: number; hit: boolean } | null;

const Bug = ({ gold }: { gold?: boolean }) => (
  <svg viewBox="0 0 60 60" aria-hidden="true"><g stroke="#14051f" strokeWidth="4" strokeLinecap="round"><path d="M14 22L4 15M12 33H1M15 43L6 52M46 22l10-7M48 33h11M45 43l9 9M24 13l-6-9M36 13l6-9" /></g>
    <ellipse cx="30" cy="34" rx="18" ry="21" fill={gold ? '#f7b916' : '#00d5c0'} /><path d="M30 14c12 0 18 9 18 20S41 55 30 55z" fill={gold ? '#dd9200' : '#009e8f'} /><path d="M30 16v38" stroke="#14051f" strokeWidth="2.5" />
    <circle cx="30" cy="15" r="9" fill="#14051f" /><circle cx="26" cy="13" r="3" fill="#fff" /><circle cx="34" cy="13" r="3" fill="#fff" /></svg>
);
const Agent = () => (
  <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M8 60c0-16 9-23 22-23s22 7 22 23z" fill="#3a3f52" /><path d="M24 37l6 9 6-9-6-3z" fill="#fff" /><path d="M28 42h4l2 14-4 4-4-4z" fill="#e23d32" /><circle cx="30" cy="23" r="13" fill="#ffd2ad" /><path d="M16 19c0-10 6-14 14-14s14 4 14 14l-5-3H21z" fill="#2b0c29" /><path d="M20 21h9v5h-9zM31 21h9v5h-9zM29 23h2" fill="#14051f" stroke="#14051f" /></svg>
);

export function Chasse({ onEnd }: GameProps) {
  const [cells, setCells] = useState<Cell[]>(() => Array(12).fill(null));
  const points = useRef(0);
  const [shown, setShown] = useState(0);
  const next = useRef(0.4);
  const clock = useRef(0);
  const { left } = useCountdown(30, () => onEnd(cap(points.current)));
  useLoop((_, t) => {
    clock.current = t;
    const spawn = t >= next.current;
    if (spawn) next.current = t + Math.max(0.28, 0.72 - t * 0.014);
    setCells((old) => {
      let changed = false;
      const cs = old.map((c) => { if (c && t > c.until) { changed = true; return null; } return c; });
      if (spawn) {
        const free = cs.flatMap((c, i) => (c ? [] : [i]));
        if (free.length) {
          const r = Math.random();
          cs[free[roll(free.length)]] = { kind: r < 0.22 ? 'agent' : r < 0.3 ? 'gold' : 'bug', until: t + Math.max(0.75, 1.5 - t * 0.02), hit: false };
          changed = true;
        }
      }
      return changed ? cs : old;
    });
  });
  const tap = (i: number) => {
    const c = cells[i];
    if (!c || c.hit || left <= 0) return;
    points.current = Math.max(0, points.current + (c.kind === 'bug' ? 2.2 : c.kind === 'gold' ? 6 : -8));
    setShown(Math.round(points.current));
    setCells((cs) => cs.map((x, k) => (k === i && x ? { ...x, hit: true, until: clock.current + 0.18 } : x)));
  };
  return (
    <>
      <Bar left={left} total={30} score={shown} />
      <div className="chasse">
        {cells.map((c, i) => <button key={i} className={c ? `${c.kind} ${c.hit ? 'hit' : ''}` : ''} onPointerDown={() => tap(i)} onKeyDown={(e) => e.key === 'Enter' && tap(i)} aria-label={!c ? 'Vide' : c.kind === 'agent' ? 'Inspecteur' : 'Bug'}>{c && (c.kind === 'agent' ? <Agent /> : <Bug gold={c.kind === 'gold'} />)}</button>)}
      </div>
    </>
  );
}
