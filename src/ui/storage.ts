import { BALANCES, type Mode } from '../config/balance';
import { STATE_VERSION, type GameState } from '../engine';

/** Une partie enregistrée. `startedAt` fait le lien entre les battements et l'heure réelle. */
export interface Save { game: GameState; startedAt: number; savedAt: number }
export const MODES: Mode[] = ['semaine', 'infini', 'rapide'];

const key = (mode: Mode) => `bug-bancaire/partie/${mode}`;
const OLD = 'bug-bancaire/partie';
const TUTORIAL = 'bug-bancaire/tutoriel-vu';
const ACHIEVEMENTS = 'bug-bancaire/succes';

/** Le stockage peut être bloqué ou plein (navigation privée) : le jeu continue alors sans sauvegarde. */
const safe = <T,>(f: () => T, fallback: T): T => { try { return f(); } catch { return fallback; } };

export const save = (x: Save) => safe(() => { localStorage.setItem(key(x.game.mode), JSON.stringify(x)); return true; }, false);
export const clear = (mode: Mode) => safe(() => localStorage.removeItem(key(mode)), undefined);
export const load = (mode: Mode): Save | null => safe(() => {
  const x = JSON.parse(localStorage.getItem(key(mode)) ?? 'null') as Save | null;
  return x && x.game?.version === STATE_VERSION && x.game.mode === mode ? x : null;
}, null);

/** Reprend une partie enregistrée avant l'arrivée des modes : c'était forcément une partie rapide. */
export const migrate = () => safe(() => {
  const old = JSON.parse(localStorage.getItem(OLD) ?? 'null');
  if (!old) return;
  if (old.version === 1 && !load('rapide')) {
    const zero = { deposited: 0, tradeGain: 0, built: 0, upgraded: 0, posts: 0, choices: 0, missions: 0, controls: 0 };
    const game = {
      ...old, version: STATE_VERSION, mode: 'rapide', startOfDay: 0, startWeekday: 0,
      total: BALANCES.rapide.time.days * BALANCES.rapide.time.dayTicks,
      events: [], nextEventAt: 0, recentEvents: [], missions: [], control: null,
      cryptos: old.cryptos.map((c: object) => ({ ...c, long: [] })), coins: old.coins.map((c: object) => ({ ...c, long: [] })),
      players: old.players.map(({ businesses, ...p }: { businesses: Record<string, number>; stats: object }) => ({
        ...p, autoDeposit: false, works: [], boosts: [], stats: { ...zero, ...p.stats },
        sites: Object.entries(businesses).flatMap(([id, n]) => Array.from({ length: n }, () => ({ id, level: 0 }))),
      })),
    } as GameState;
    save({ game, startedAt: 0, savedAt: Date.now() });
  }
  localStorage.removeItem(OLD);
}, undefined);

const tutoKey = (long: boolean) => (long ? `${TUTORIAL}-long` : TUTORIAL);
export const tutorialSeen = (long: boolean) => safe(() => localStorage.getItem(tutoKey(long)) === '1', false);
export const markTutorial = (long: boolean) => safe(() => localStorage.setItem(tutoKey(long), '1'), undefined);

export const loadAchievements = (): string[] => safe(() => {
  const x = JSON.parse(localStorage.getItem(ACHIEVEMENTS) ?? '[]');
  return Array.isArray(x) ? x : [];
}, []);
export const saveAchievements = (ids: string[]) => safe(() => localStorage.setItem(ACHIEVEMENTS, JSON.stringify(ids)), undefined);
