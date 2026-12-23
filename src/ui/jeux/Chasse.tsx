import { useRef, useState } from 'react';
import { Bar, cap, roll, useCountdown, useLoop, type GameProps } from './outils';

type Kind = 'bug' | 'gold' | 'tank' | 'agent';
type Cell = { kind: Kind; until: number; life: number; hit: boolean } | null;
/** Rythme d'apparition (début, fin), temps d'affichage (début, fin), part d'inspecteurs, part de bugs blindés, cases. */
const LEVELS = [
  { every: [0.75, 0.5], stay: [1.5, 1.1], agent: 0.18, tank: 0, cells: 12 },
  { every: [0.58, 0.34], stay: [1.08, 0.72], agent: 0.26, tank: 0.12, cells: 12 },
  { every: [0.48, 0.27], stay: [0.9, 0.58], agent: 0.3, tank: 0.18, cells: 16 },
  { every: [0.4, 0.22], stay: [0.78, 0.48], agent: 0.34, tank: 0.22, cells: 16 },
];
const WORTH: Record<Kind, number> = { bug: 1, gold: 3, tank: 2, agent: 0 };

const Bug = ({ gold, shell }: { gold?: boolean; shell?: boolean }) => (
  <svg viewBox="0 0 60 60" aria-hidden="true"><g stroke="#14051f" strokeWidth="4" strokeLinecap="round"><path d="M14 22L4 15M12 33H1M15 43L6 52M46 22l10-7M48 33h11M45 43l9 9M24 13l-6-9M36 13l6-9" /></g>
    <ellipse cx="30" cy="34" rx="18" ry="21" fill={gold ? '#f7b916' : '#00d5c0'} /><path d="M30 14c12 0 18 9 18 20S41 55 30 55z" fill={gold ? '#dd9200' : '#009e8f'} /><path d="M30 16v38" stroke="#14051f" strokeWidth="2.5" />{shell && <path d="M13 32c0-24 34-24 34 0 0 10-6 18-17 20-11-2-17-10-17-20z" fill="#8b93a8" stroke="#14051f" strokeWidth="2.5" />}
    <circle cx="30" cy="15" r="9" fill="#14051f" /><circle cx="26" cy="13" r="3" fill="#fff" /><circle cx="34" cy="13" r="3" fill="#fff" /></svg>
);
const Agent = () => (
  <svg viewBox="0 0 60 60" aria-hidden="true"><path d="M8 60c0-16 9-23 22-23s22 7 22 23z" fill="#3a3f52" /><path d="M24 37l6 9 6-9-6-3z" fill="#fff" /><path d="M28 42h4l2 14-4 4-4-4z" fill="#e23d32" /><circle cx="30" cy="23" r="13" fill="#ffd2ad" /><path d="M16 19c0-10 6-14 14-14s14 4 14 14l-5-3H21z" fill="#2b0c29" /><path d="M20 21h9v5h-9zM31 21h9v5h-9zM29 23h2" fill="#14051f" stroke="#14051f" /></svg>
);

export function Chasse({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const [cells, setCells] = useState<Cell[]>(() => Array(L.cells).fill(null));
  // Le score est la part des bugs attrapés : en rater compte autant que se tromper.
  const tally = useRef({ got: 0, all: 0, wrong: 0 });
  const [shown, setShown] = useState(0);
  const next = useRef(0.4);
  const clock = useRef(0);
  const result = () => { const { got, all, wrong } = tally.current; return cap((100 * got) / Math.max(1, all) - wrong * 7); };
  const { left } = useCountdown(30, () => onEnd(result()));
  useLoop((_, t) => {
    clock.current = t;
    const mix = ([a, b]: number[]) => a + (b - a) * Math.min(1, t / 26);
    const spawn = t >= next.current && t < 29;
    if (spawn) next.current = t + mix(L.every);
    setCells((old) => {
      let changed = false;
      const cs = old.map((c) => {
        if (!c || t <= c.until) return c;
        if (!c.hit) tally.current.all += WORTH[c.kind];
        changed = true;
        return null;
      });
      if (spawn) {
        const free = cs.flatMap((c, i) => (c ? [] : [i]));
        if (free.length) {
          const r = Math.random();
          const kind: Kind = r < L.agent ? 'agent' : r < L.agent + L.tank ? 'tank' : r > 0.95 ? 'gold' : 'bug';
          cs[free[roll(free.length)]] = { kind, until: t + mix(L.stay) * (kind === 'tank' ? 1.35 : 1), life: kind === 'tank' ? 2 : 1, hit: false };
          changed = true;
        }
      }
      return changed ? cs : old;
    });
  });
  const tap = (i: number) => {
    const c = cells[i];
    if (!c || c.hit || left <= 0) return;
    const dead = c.life <= 1;
    if (c.kind === 'agent') tally.current.wrong++;
    else if (dead) { tally.current.got += WORTH[c.kind]; tally.current.all += WORTH[c.kind]; setShown(shown + 1); }
    setCells((cs) => cs.map((x, k) => (k === i && x ? { ...x, life: x.life - 1, hit: dead, until: dead ? clock.current + 0.16 : x.until } : x)));
  };
  return (
    <>
      <Bar left={left} total={30} score={shown} />
      <div className={`chasse c${L.cells}`}>
        {cells.map((c, i) => <button key={i} className={c ? `k-${c.kind} ${c.hit ? 'hit' : ''}` : ''} onPointerDown={() => tap(i)} onKeyDown={(e) => e.key === 'Enter' && tap(i)} aria-label={!c ? 'Vide' : c.kind === 'agent' ? 'Inspecteur' : c.kind === 'tank' ? 'Bug blindé' : 'Bug'}>{c && (c.kind === 'agent' ? <Agent /> : <Bug gold={c.kind === 'gold'} shell={c.kind === 'tank' && c.life > 1} />)}</button>)}
      </div>
    </>
  );
}
