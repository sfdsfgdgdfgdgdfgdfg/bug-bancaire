import { countOf, ranking } from './selectors';
import type { GameState, Player } from './types';

/** Titre de fin de partie, selon la façon de jouer. */
export function endTitle(s: GameState, p: Player): string {
  const x = p.stats;
  const rank = ranking(s).findIndex((q) => q.id === p.id) + 1;
  const shady = x.bugs + x.traps + x.rumors + x.dumps + x.robs + x.robFails;
  if (s.bank.percent >= 100) return 'Propriétaire de la banque';
  if (s.total !== null && p.vault < 1) return 'Tout laissé à la banque';
  if (x.freezes >= 2) return 'Compte gelé, plusieurs fois';
  if (x.traps >= 2) return 'Tombé dans tous les pièges';
  if (x.robs >= 2 && rank <= 3) return 'Perceur de coffres';
  if (x.robFails >= 2) return 'Mauvais cambrioleur';
  if (x.dumps && rank <= 3) return 'Parti avec la caisse';
  if (x.rumors >= 3) return 'Lanceur de rumeurs';
  if (rank === 1 && shady === 0) return 'Premier sans tricher';
  if (rank === 1) return 'Premier, à sa manière';
  if (rank === 8 && shady === 0) return 'Honnête et dernier';
  if (rank === 8) return 'Dernier';
  if (countOf(p, 'kebab') >= 3) return 'Roi du kebab';
  if (countOf(p, 'farm') >= 1) return 'Mineur de cryptos';
  if (x.trades >= 60) return 'Trader compulsif';
  if (shady === 0) return 'Client modèle';
  if (x.bugs >= 3) return 'Chasseur de bugs';
  return 'Petit épargnant';
}
