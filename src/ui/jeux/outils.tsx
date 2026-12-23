import { useEffect, useRef, useState } from 'react';

/** Chaque mini-jeu appelle `onEnd` une seule fois, avec un score de 0 à 100. `tier` : 0 facile, 1 normal, 2 dur, 3 infernal. */
export interface GameProps { tier: number; onEnd: (score: number) => void }

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const roll = (n: number) => Math.floor(Math.random() * n);
export const cap = (n: number) => Math.round(Math.min(100, Math.max(0, n)));

/** Appelle `step(dt, écoulé)` à chaque image, et s'arrête au démontage. */
export function useLoop(step: (dt: number, elapsed: number) => void) {
  const fn = useRef(step);
  fn.current = step;
  useEffect(() => {
    let id = 0; let last = performance.now(); let elapsed = 0;
    const run = (now: number) => {
      // Un onglet mis de côté ne doit pas faire bondir le jeu.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      fn.current(dt, elapsed);
      id = requestAnimationFrame(run);
    };
    id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Compte à rebours. Termine le jeu avec le score du moment. */
export function useCountdown(seconds: number, finish: () => void) {
  const [left, setLeft] = useState(seconds);
  const extra = useRef(0);
  const over = useRef(false);
  const shown = useRef(seconds);
  useLoop((_, elapsed) => {
    if (over.current) return;
    const rest = seconds + extra.current - elapsed;
    if (rest <= 0) { over.current = true; setLeft(0); finish(); return; }
    const tenth = Math.ceil(rest * 5) / 5;
    if (tenth !== shown.current) { shown.current = tenth; setLeft(tenth); }
  });
  return { left, add: (s: number) => { extra.current += s; } };
}

export function Bar({ left, total, score }: { left: number; total: number; score: string | number }) {
  return <div className="jbar"><div className="gauge"><i style={{ width: `${Math.min(100, (left / total) * 100)}%` }} /></div><b>{score}</b></div>;
}
