import { useEffect, useRef, useState } from 'react';
import { Bar, cap, roll, useLoop, type GameProps } from './outils';

const TIME = 32; const H = 360; const LINE = 306;
/** Secondes entre deux notes, durée de chute, marge d'erreur, part de notes doubles. */
const LEVELS = [{ beat: 0.85, fall: 2, slack: 0.24, twin: 0 }, { beat: 0.6, fall: 1.6, slack: 0.18, twin: 0.06 }, { beat: 0.46, fall: 1.35, slack: 0.15, twin: 0.14 }, { beat: 0.36, fall: 1.15, slack: 0.125, twin: 0.2 }];
const COLORS = ['#ff6b5e', '#f7b916', '#52c7e0'];
interface Beat { at: number; lane: number; hit?: boolean; lost?: boolean }

/** Taper chaque note quand elle passe la ligne. */
export function Dj({ tier, onEnd }: GameProps) {
  const L = LEVELS[tier];
  const [beats] = useState(() => {
    const all: Beat[] = [];
    let lane = roll(3);
    for (let at = 2; at < TIME - 0.6; at += L.beat) {
      // Un temps sauté de temps en temps : le rythme respire.
      if (Math.random() < 0.12) continue;
      lane = (lane + roll(3)) % 3;
      all.push({ at, lane });
      if (Math.random() < L.twin) all.push({ at, lane: (lane + 1 + roll(2)) % 3 });
    }
    return all;
  });
  const now = useRef(0);
  const [clock, setClock] = useState(0);
  const hits = useRef(0); const wrong = useRef(0); const chain = useRef(0);
  const over = useRef(false);
  const [flash, setFlash] = useState<{ lane: number; ok: boolean } | null>(null);
  useLoop((_, t) => {
    if (over.current) return;
    now.current = t;
    for (const b of beats) if (!b.hit && !b.lost && t > b.at + L.slack) { b.lost = true; chain.current = 0; }
    setClock(t);
    if (t >= TIME) { over.current = true; onEnd(cap(((hits.current - wrong.current * 0.4) / beats.length) * 100)); }
  });
  const tap = (lane: number) => {
    if (over.current) return;
    const note = beats.filter((b) => b.lane === lane && !b.hit && !b.lost && Math.abs(b.at - now.current) <= L.slack).sort((a, b) => a.at - b.at)[0];
    if (note) { note.hit = true; hits.current++; chain.current++; } else { wrong.current++; chain.current = 0; }
    setFlash({ lane, ok: !!note });
  };
  const latest = useRef(tap);
  latest.current = tap;
  useEffect(() => { if (!flash) return; const id = setTimeout(() => setFlash(null), 120); return () => clearTimeout(id); }, [flash]);
  useEffect(() => { const key = (e: KeyboardEvent) => { const lane = ['ArrowLeft', 'ArrowDown', 'ArrowRight'].indexOf(e.key); if (lane >= 0 && !e.repeat) latest.current(lane); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  return (
    <>
      <Bar left={TIME - clock} total={TIME} score={chain.current > 1 ? `${chain.current} d’affilée` : `${hits.current} juste${hits.current > 1 ? 's' : ''}`} />
      <svg className="platine" viewBox={`0 0 300 ${H}`} role="img" aria-label="Trois pistes de notes">
        <rect width="300" height={H} fill="#14051f" />{[100, 200].map((x) => <path key={x} d={`M${x} 0V${H}`} stroke="#37214a" strokeWidth="2" />)}
        {flash && <rect x={flash.lane * 100} y={LINE - 34} width="100" height="68" fill={flash.ok ? '#fff' : '#c22b22'} opacity=".35" />}
        <path d={`M0 ${LINE}H300`} stroke="#fff" strokeWidth="4" />
        {beats.map((b, i) => { const y = LINE - ((b.at - clock) / L.fall) * LINE; return b.hit || y < -20 || y > H + 20 ? null : <rect key={i} data-lane={b.lane} data-off={(b.at - clock).toFixed(3)} x={b.lane * 100 + 12} y={y - 12} width="76" height="24" fill={COLORS[b.lane]} opacity={b.lost ? 0.25 : 1} />; })}
      </svg>
      <div className="pads">{COLORS.map((c, i) => <button key={c} style={{ background: c }} onPointerDown={() => tap(i)} aria-label={`Piste ${i + 1}`} />)}</div>
    </>
  );
}
