import { useCallback, useEffect, useRef, useState } from 'react';
import { applyAction, HUMAN, newGame, tick, type Action, type GameState, type Tone } from '../engine';
import { clearGame, loadGame, saveGame } from './storage';

export interface Toast { id: number; text: string; tone: Tone }

const randomSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export function useGame() {
  const [game, setGame] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(loadGame);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [toast, setToast] = useState<Toast | null>(null);
  // La référence évite qu'une action et un battement d'horloge partent du même état.
  const ref = useRef<GameState | null>(null);

  const commit = useCallback((g: GameState | null) => { ref.current = g; setGame(g); }, []);

  const running = !!game && !game.finished && !paused;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (!ref.current) return;
      const next = tick(ref.current);
      commit(next);
      if (next.t % 3 === 0 || next.finished) saveGame(next);
    }, 1000 / speed);
    return () => clearInterval(id);
  }, [running, speed, commit]);

  useEffect(() => {
    const leave = () => {
      if (!ref.current) return;
      saveGame(ref.current);
      if (document.hidden && !ref.current.finished) setPaused(true);
    };
    document.addEventListener('visibilitychange', leave);
    window.addEventListener('pagehide', leave);
    return () => { document.removeEventListener('visibilitychange', leave); window.removeEventListener('pagehide', leave); };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  const act = useCallback((action: Action): boolean => {
    if (!ref.current) return false;
    const { state, outcome } = applyAction(ref.current, HUMAN, action);
    if (outcome.ok) { commit(state); saveGame(state); }
    setToast({ id: Date.now(), text: outcome.message, tone: outcome.ok ? outcome.tone : 'bad' });
    return outcome.ok;
  }, [commit]);

  const start = useCallback((seed?: string) => {
    const g = newGame({ seed: seed?.trim().toUpperCase() || randomSeed() });
    saveGame(g);
    commit(g);
    setToast(null);
    setPaused(false);
  }, [commit]);
  const resume = useCallback(() => { commit(saved); setPaused(false); }, [commit, saved]);
  /** Retour à l'accueil. La partie en cours reste sauvegardée, une partie finie est effacée. */
  const home = useCallback(() => {
    const g = ref.current;
    if (g && !g.finished) { saveGame(g); setSaved(g); } else { clearGame(); setSaved(null); }
    commit(null);
  }, [commit]);

  return { game, saved, paused, setPaused, speed, setSpeed, toast, act, start, resume, home };
}
