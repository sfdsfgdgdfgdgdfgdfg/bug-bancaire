import { STATE_VERSION, type GameState } from '../engine';

const KEY = 'bug-bancaire/partie';
const TUTORIAL = 'bug-bancaire/tutoriel-vu';

/** Le stockage peut être bloqué ou plein (navigation privée) : le jeu continue alors sans sauvegarde. */
const safe = <T,>(f: () => T, fallback: T): T => { try { return f(); } catch { return fallback; } };

export const saveGame = (g: GameState) => safe(() => localStorage.setItem(KEY, JSON.stringify(g)), undefined);
export const clearGame = () => safe(() => localStorage.removeItem(KEY), undefined);
export const loadGame = (): GameState | null => safe(() => {
  const g = JSON.parse(localStorage.getItem(KEY) ?? 'null') as GameState | null;
  return g && g.version === STATE_VERSION && Array.isArray(g.players) ? g : null;
}, null);
export const tutorialSeen = () => safe(() => localStorage.getItem(TUTORIAL) === '1', false);
export const markTutorial = () => safe(() => localStorage.setItem(TUTORIAL, '1'), undefined);
